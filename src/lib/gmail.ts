import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";
export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"];

export function googleRedirectUri(origin: string) {
  return `${process.env.NEXT_PUBLIC_APP_URL || origin}/api/gmail/callback`;
}

export function googleAuthUrl(origin: string, state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleRedirectUri(origin),
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function exchangeCode(code: string, origin: string) {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: googleRedirectUri(origin),
      grant_type: "authorization_code",
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || "Google sign-in failed");
  const payload = JSON.parse(Buffer.from(String(j.id_token).split(".")[1]!, "base64url").toString());
  return { refresh_token: j.refresh_token as string | undefined, access_token: j.access_token as string, expires_in: j.expires_in as number, email: String(payload.email).toLowerCase() };
}

async function accessToken(admin: SupabaseClient, accountId: string) {
  const { data: tok } = await admin.from("email_tokens").select("*").eq("account_id", accountId).single();
  if (!tok) throw new Error("Not connected");
  if (tok.access_token && tok.expires_at && new Date(tok.expires_at).getTime() > Date.now() + 60_000) return tok.access_token as string;
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: tok.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error === "invalid_grant" ? "Gmail access was revoked — reconnect" : j.error_description || "Token refresh failed");
  await admin
    .from("email_tokens")
    .update({ access_token: j.access_token, expires_at: new Date(Date.now() + j.expires_in * 1000).toISOString() })
    .eq("account_id", accountId);
  return j.access_token as string;
}

const ADDR_RE = /[A-Z0-9._%+'-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const addrs = (s: string | undefined) => (s?.match(ADDR_RE) ?? []).map((a) => a.toLowerCase());

type GmailMsg = {
  id: string;
  threadId: string;
  snippet: string;
  internalDate: string;
  payload: { headers: { name: string; value: string }[] };
};

/** Sync one Gmail account: log emails to/from known contacts as interactions. */
export async function syncAccount(admin: SupabaseClient, account: { id: string; user_id: string; email: string; last_synced_at: string | null }) {
  const started = new Date();
  try {
    const token = await accessToken(admin, account.id);
    const since = account.last_synced_at ? new Date(account.last_synced_at).getTime() - 10 * 60_000 : Date.now() - 30 * 86_400_000;
    const q = `after:${Math.floor(since / 1000)} -in:chats -category:promotions -category:social`;
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const u = new URL(`${API}/messages`);
      u.searchParams.set("q", q);
      u.searchParams.set("maxResults", "100");
      if (pageToken) u.searchParams.set("pageToken", pageToken);
      const r = await fetch(u, { headers: { authorization: `Bearer ${token}` } });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message || "Gmail list failed");
      (j.messages ?? []).forEach((m: { id: string }) => ids.push(m.id));
      pageToken = j.nextPageToken;
    } while (pageToken && ids.length < 500);

    // Skip ones we already have
    const { data: known } = await admin.from("email_messages").select("provider_id").eq("account_id", account.id).in("provider_id", ids.length ? ids : ["-"]);
    const knownSet = new Set((known ?? []).map((k) => k.provider_id));
    const todo = ids.filter((id) => !knownSet.has(id));

    let logged = 0;
    for (let i = 0; i < todo.length; i += 20) {
      const batch = todo.slice(i, i + 20);
      const msgs = await Promise.all(
        batch.map(async (id) => {
          const u = `${API}/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject`;
          const r = await fetch(u, { headers: { authorization: `Bearer ${token}` } });
          return r.ok ? ((await r.json()) as GmailMsg) : null;
        }),
      );
      for (const m of msgs) {
        if (!m) continue;
        const h = (n: string) => m.payload.headers.find((x) => x.name.toLowerCase() === n.toLowerCase())?.value;
        const from = addrs(h("From"))[0] ?? "";
        const to = [...addrs(h("To")), ...addrs(h("Cc"))];
        const direction = from === account.email ? "out" : "in";
        const others = (direction === "out" ? to : [from]).filter((a) => a !== account.email);
        if (!others.length) continue;
        const { data: contacts } = await admin.from("contacts").select("id").overlaps("emails", others).limit(5);
        if (!contacts?.length) continue;
        const sentAt = new Date(Number(m.internalDate)).toISOString();
        const subject = h("Subject") || "(no subject)";
        for (const c of contacts) {
          const { data: em, error } = await admin
            .from("email_messages")
            .insert({
              account_id: account.id,
              user_id: account.user_id,
              contact_id: c.id,
              provider_id: contacts.length > 1 ? `${m.id}:${c.id}` : m.id,
              thread_id: m.threadId,
              direction,
              from_addr: from,
              to_addrs: to,
              subject,
              snippet: m.snippet,
              sent_at: sentAt,
            })
            .select("id")
            .single();
          if (error) continue; // duplicate
          await admin.from("interactions").insert({
            contact_id: c.id,
            author_id: account.user_id,
            type: "email",
            occurred_at: sentAt,
            summary: `${direction === "out" ? "You emailed" : "Email received"}: ${subject}`,
            body: decodeEntities(m.snippet),
            email_message_id: em.id,
          });
          logged++;
        }
      }
    }
    await admin.from("email_accounts").update({ last_synced_at: started.toISOString(), last_error: null }).eq("id", account.id);
    return { scanned: todo.length, logged };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await admin.from("email_accounts").update({ last_error: msg }).eq("id", account.id);
    throw e;
  }
}

function decodeEntities(s: string) {
  return s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

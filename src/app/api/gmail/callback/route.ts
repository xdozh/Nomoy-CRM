import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireMember, supabaseAdmin } from "@/lib/supabase/server";
import { exchangeCode, syncAccount } from "@/lib/gmail";

export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/me/email?${q}`, req.url));
  try {
    const { user } = await requireMember();
    const jar = await cookies();
    if (!url.searchParams.get("state") || url.searchParams.get("state") !== jar.get("gmail_oauth_state")?.value) {
      return back("error=state");
    }
    if (url.searchParams.get("error")) return back(`error=${encodeURIComponent(url.searchParams.get("error")!)}`);
    const tok = await exchangeCode(url.searchParams.get("code") || "", url.origin);
    const admin = supabaseAdmin();
    const { data: acct, error } = await admin
      .from("email_accounts")
      .upsert({ user_id: user.id, email: tok.email, provider: "gmail", last_error: null }, { onConflict: "user_id,email" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const existing = await admin.from("email_tokens").select("refresh_token").eq("account_id", acct.id).maybeSingle();
    const refresh = tok.refresh_token || existing.data?.refresh_token;
    if (!refresh) return back("error=no_refresh_token");
    await admin.from("email_tokens").upsert({
      account_id: acct.id,
      refresh_token: refresh,
      access_token: tok.access_token,
      expires_at: new Date(Date.now() + tok.expires_in * 1000).toISOString(),
    });
    await syncAccount(admin, acct).catch(() => {});
    const res = back("connected=1");
    res.cookies.delete("gmail_oauth_state");
    return res;
  } catch (e) {
    if (e instanceof Response) return NextResponse.redirect(new URL("/login", req.url));
    return back(`error=${encodeURIComponent(e instanceof Error ? e.message : "failed")}`);
  }
}

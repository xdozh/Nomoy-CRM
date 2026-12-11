import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getPublishedCard, logCardEvent } from "@/lib/cards";
import { todayISO } from "@/lib/utils";

const clip = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Someone filled "Share your details" on a public card → new contact for the card owner. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (b.website) return NextResponse.json({ ok: true }); // honeypot
  const name = clip(b.name, 120);
  const email = clip(b.email, 200).toLowerCase();
  const phone = clip(b.phone, 40);
  if (!name || (!email && !phone)) return NextResponse.json({ error: "Name and email or phone required" }, { status: 400 });
  const p = await getPublishedCard(clip(b.slug, 40));
  if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const admin = supabaseAdmin();

  // basic flood guard: max 30 exchanges per card per hour
  const { count } = await admin
    .from("card_exchanges")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", p.id)
    .gte("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) > 30) return NextResponse.json({ error: "Try later" }, { status: 429 });

  const [first, ...rest] = name.split(/\s+/);
  let contactId: string | null = null;
  if (email) {
    const { data } = await admin.from("contacts").select("id").contains("emails", [email]).limit(1);
    contactId = data?.[0]?.id ?? null;
  }
  if (!contactId) {
    const { data, error } = await admin
      .from("contacts")
      .insert({
        owner_id: p.id,
        created_by: p.id,
        first_name: first,
        last_name: rest.join(" ") || null,
        company: clip(b.company) || null,
        title: clip(b.title) || null,
        emails: email ? [email] : [],
        phones: phone ? [phone] : [],
        source: "card_exchange",
        met_at: new Date().toISOString(),
        needs_review: true,
      })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: "Could not save" }, { status: 500 });
    contactId = data.id;
  }
  const message = clip(b.message, 1000);
  await Promise.all([
    admin.from("card_exchanges").insert({ profile_id: p.id, name, email: email || null, phone: phone || null, company: clip(b.company) || null, title: clip(b.title) || null, message: message || null, contact_id: contactId }),
    admin.from("interactions").insert({ contact_id: contactId, author_id: p.id, type: "met", summary: `Shared their details via your digital card${message ? `: “${message}”` : ""}` }),
    admin.from("tasks").insert({ contact_id: contactId, assignee_id: p.id, created_by: p.id, title: `Follow up with ${name}`, due_on: todayISO(1) }),
    logCardEvent(p.id, b.src, "exchange"),
  ]);
  return NextResponse.json({ ok: true });
}

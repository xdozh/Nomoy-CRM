import { requireMember } from "@/lib/supabase/server";

const cell = (v: unknown) => {
  const s = Array.isArray(v) ? v.join("; ") : v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET() {
  try {
    const { supabase } = await requireMember();
    const { data } = await supabase.from("contacts").select("*, event:events(name)").order("created_at");
    const cols = ["first_name", "last_name", "title", "company", "emails", "phones", "website", "linkedin", "address", "city", "country", "about", "tags", "event", "met_at", "last_contacted_at", "next_step", "next_step_due", "source", "created_at"];
    const rows = (data ?? []).map((c) => cols.map((k) => cell(k === "event" ? c.event?.name : c[k])).join(","));
    return new Response("﻿" + [cols.join(","), ...rows].join("\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="nomoy-contacts-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Export failed", { status: 500 });
  }
}

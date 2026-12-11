import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { syncAccount } from "@/lib/gmail";

export const maxDuration = 300;

/** Called every 15 min by the cron container (docker-compose.yml). Protected by CRON_SECRET. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = supabaseAdmin();
  const { data: accounts } = await admin.from("email_accounts").select("*");
  const results: Record<string, unknown> = {};
  for (const a of accounts ?? []) {
    results[a.email] = await syncAccount(admin, a).catch((e) => ({ error: String(e?.message ?? e) }));
  }
  return NextResponse.json(results);
}

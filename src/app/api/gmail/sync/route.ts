import { NextResponse } from "next/server";
import { requireMember, supabaseAdmin } from "@/lib/supabase/server";
import { syncAccount } from "@/lib/gmail";

export const maxDuration = 60;

export async function POST() {
  try {
    const { user } = await requireMember();
    const admin = supabaseAdmin();
    const { data: accounts } = await admin.from("email_accounts").select("*").eq("user_id", user.id);
    let logged = 0;
    for (const a of accounts ?? []) logged += (await syncAccount(admin, a)).logged;
    return NextResponse.json({ logged });
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sync failed" }, { status: 500 });
  }
}

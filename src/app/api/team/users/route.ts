import { NextResponse } from "next/server";
import { requireMember, supabaseAdmin } from "@/lib/supabase/server";

/** Admin: create a team account with a password. */
export async function POST(req: Request) {
  try {
    const { profile } = await requireMember();
    if (profile.role !== "admin") return NextResponse.json({ error: "Admins only" }, { status: 403 });
    const b = await req.json();
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    const role = b.role === "admin" ? "admin" : "member";
    if (!email.includes("@") || password.length < 8) {
      return NextResponse.json({ error: "Valid email and a password of 8+ characters required" }, { status: 400 });
    }
    const admin = supabaseAdmin();
    await admin.from("invites").upsert({ email, role, invited_by: profile.id });
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: String(b.full_name || "").trim() || undefined },
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ id: data.user.id });
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

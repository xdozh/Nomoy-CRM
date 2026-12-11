import { NextResponse } from "next/server";
import { requireMember, supabaseAdmin } from "@/lib/supabase/server";

/** Admin: reset a password, or remove / restore access. body: { password } | { action: "remove" | "restore" } */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { profile } = await requireMember();
    if (profile.role !== "admin") return NextResponse.json({ error: "Admins only" }, { status: 403 });
    const { id } = await params;
    const b = await req.json();
    const admin = supabaseAdmin();
    if (typeof b.password === "string") {
      if (b.password.length < 8) return NextResponse.json({ error: "Password must be 8+ characters" }, { status: 400 });
      const { error } = await admin.auth.admin.updateUserById(id, { password: b.password });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }
    if (b.action === "remove" || b.action === "restore") {
      if (id === profile.id) return NextResponse.json({ error: "You can't remove yourself" }, { status: 400 });
      const remove = b.action === "remove";
      const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: remove ? "876000h" : "none" });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await admin.from("profiles").update({ role: remove ? "disabled" : "member" }).eq("id", id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Nothing to do" }, { status: 400 });
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

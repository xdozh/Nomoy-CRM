import { NextResponse } from "next/server";
import { requireMember } from "@/lib/supabase/server";
import { geocode } from "@/lib/ai";

export async function GET(req: Request) {
  try {
    await requireMember();
    const q = new URL(req.url).searchParams.get("q") || "";
    return NextResponse.json(await geocode(q));
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json(null);
  }
}

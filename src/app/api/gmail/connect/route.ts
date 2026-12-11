import { NextResponse } from "next/server";
import { requireMember } from "@/lib/supabase/server";
import { googleAuthUrl } from "@/lib/gmail";

export async function GET(req: Request) {
  try {
    await requireMember();
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/me/email?error=not_configured", req.url));
  }
  const state = crypto.randomUUID();
  const res = NextResponse.redirect(googleAuthUrl(new URL(req.url).origin, state));
  res.cookies.set("gmail_oauth_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}

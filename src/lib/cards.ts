import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export async function getPublishedCard(slug: string) {
  const admin = supabaseAdmin();
  const { data } = await admin
    .from("profiles")
    .select("*")
    .eq("slug", slug.toLowerCase())
    .eq("card_published", true)
    .in("role", ["admin", "member"])
    .maybeSingle();
  return data as Profile | null;
}

export function avatarUrl(p: Pick<Profile, "avatar_path">) {
  if (!p.avatar_path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${p.avatar_path}`;
}

export async function logCardEvent(profileId: string, source: string | null | undefined, action: "view" | "save" | "exchange") {
  const s = source === "qr" || source === "nfc" ? source : "link";
  await supabaseAdmin().from("card_views").insert({ profile_id: profileId, source: s, action });
}

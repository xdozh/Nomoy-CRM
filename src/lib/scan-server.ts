import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { extractCard, geocode } from "@/lib/ai";
import type { CardFields, Contact } from "@/lib/types";

export async function uploadCardImage(supabase: SupabaseClient, base64: string) {
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("cards")
    .upload(path, Buffer.from(base64, "base64"), { contentType: "image/jpeg" });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

export async function findDuplicates(supabase: SupabaseClient, f: Pick<CardFields, "emails" | "phones" | "first_name" | "last_name" | "company">) {
  const found = new Map<string, Pick<Contact, "id" | "first_name" | "last_name" | "company" | "emails">>();
  const cols = "id, first_name, last_name, company, emails";
  if (f.emails.length) {
    const { data } = await supabase.from("contacts").select(cols).overlaps("emails", f.emails).limit(5);
    data?.forEach((c) => found.set(c.id, c));
  }
  if (f.phones.length) {
    const { data } = await supabase.from("contacts").select(cols).overlaps("phones", f.phones).limit(5);
    data?.forEach((c) => found.set(c.id, c));
  }
  if (f.first_name && f.last_name) {
    const { data } = await supabase
      .from("contacts")
      .select(cols)
      .ilike("first_name", f.first_name)
      .ilike("last_name", f.last_name)
      .limit(5);
    data?.forEach((c) => found.set(c.id, c));
  }
  return [...found.values()];
}

export interface ScanInput {
  front: string;
  back?: string | null;
  event_id?: string | null;
  lat?: number | null;
  lng?: number | null;
  captured_at?: string | null;
}

export async function extractAndStore(supabase: SupabaseClient, input: ScanInput) {
  const images = [{ data: input.front, mediaType: "image/jpeg" as const }];
  if (input.back) images.push({ data: input.back, mediaType: "image/jpeg" as const });
  const [fields, frontPath, backPath] = await Promise.all([
    extractCard(images),
    uploadCardImage(supabase, input.front),
    input.back ? uploadCardImage(supabase, input.back) : Promise.resolve(null),
  ]);
  const duplicates = await findDuplicates(supabase, fields);
  return { fields, frontPath, backPath, duplicates };
}

/** Create a contact straight from a scan (used by offline queue / bulk import). */
export async function createContactFromScan(
  supabase: SupabaseClient,
  input: ScanInput,
  opts: { source?: "scan" | "import"; userId?: string } = {},
) {
  const { fields, frontPath, backPath, duplicates } = await extractAndStore(supabase, input);
  const geo = await geocode([fields.address, fields.city, fields.country].filter(Boolean).join(", "));
  const met_at = input.captured_at || new Date().toISOString();
  const row = {
    first_name: fields.first_name || null,
    last_name: fields.last_name || null,
    title: fields.title || null,
    company: fields.company || null,
    emails: fields.emails,
    phones: fields.phones,
    website: fields.website || null,
    linkedin: fields.linkedin || null,
    address: fields.address || null,
    city: fields.city || null,
    country: fields.country || null,
    about: fields.about || null,
    lat: geo?.lat ?? null,
    lng: geo?.lng ?? null,
    source: opts.source ?? "scan",
    event_id: input.event_id || null,
    met_at,
    met_lat: input.lat ?? null,
    met_lng: input.lng ?? null,
    card_front_path: frontPath,
    card_back_path: backPath,
    needs_review: true,
    tags: duplicates.length ? ["possible-duplicate"] : [],
    ...(opts.userId ? { owner_id: opts.userId, created_by: opts.userId } : {}),
  };
  const { data, error } = await supabase.from("contacts").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  await supabase.from("interactions").insert({
    contact_id: data.id,
    type: "met",
    occurred_at: met_at,
    summary: "Met in person — card scanned",
    ...(opts.userId ? { author_id: opts.userId } : {}),
  });
  return { id: data.id as string, fields, duplicates };
}

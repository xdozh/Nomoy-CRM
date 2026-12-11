import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { CardFields } from "@/lib/types";

const MODEL = process.env.NOMOY_AI_MODEL || "claude-opus-5-5";

const CardSchema = z.object({
  first_name: z.string(),
  last_name: z.string(),
  title: z.string(),
  company: z.string(),
  emails: z.array(z.string()),
  phones: z.array(z.string()),
  website: z.string(),
  linkedin: z.string(),
  address: z.string(),
  city: z.string(),
  country: z.string(),
  about: z.string(),
});

const PROMPT = `You are reading a photographed business card (one or two images: front and back).
Extract the person's details exactly as printed. Rules:
- Use "" for anything not on the card; never invent data.
- Phones: keep the international format with + and country code when printed; if a local number has no country code but the address/country makes it clear, add it. Label-free, one string per number.
- Emails lowercase. Website without tracking params.
- If several people are on the card, extract the most prominent one.
- address: full postal address on one line. city and country as separate fields (country as full English name).
- about: one short sentence on what the company/person does, only if the card states it (tagline, services). Otherwise "".
- Transliterate names into Latin script if the card is in another script but also shows the Latin version; prefer the Latin version.`;

export type ImageInput = { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };

export async function extractCard(images: ImageInput[]): Promise<CardFields> {
  // Local end-to-end tests only: skip the AI call and return a fixed card.
  if (process.env.NOMOY_FAKE_AI === "1" && !process.env.VERCEL) return FAKE_CARD;
  const client = new Anthropic();
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(CardSchema) },
    messages: [
      {
        role: "user",
        content: [
          ...images.map((img) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: img.mediaType, data: img.data },
          })),
          { type: "text" as const, text: PROMPT },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("Could not read this card. Try a clearer photo.");
  }
  const out = response.parsed_output;
  return {
    ...out,
    emails: out.emails.map((e) => e.trim().toLowerCase()).filter(Boolean),
    phones: out.phones.map((p) => p.trim()).filter(Boolean),
  };
}

/** Best-effort geocode with OpenStreetMap Nominatim. Returns null on any failure. */
export async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  if (!query.trim()) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const r = await fetch(url, { headers: { "User-Agent": "NomoyCRM/1.0" }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const j = (await r.json()) as { lat: string; lon: string }[];
    if (!j[0]) return null;
    return { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) };
  } catch {
    return null;
  }
}

const FAKE_CARD: CardFields = {
  first_name: "Layla",
  last_name: "Haddad",
  title: "Head of Procurement",
  company: "Gulf Steel Trading LLC",
  emails: ["layla.haddad@gulfsteel.ae"],
  phones: ["+971 50 123 4567"],
  website: "gulfsteel.ae",
  linkedin: "",
  address: "Office 1204, Business Bay",
  city: "Dubai",
  country: "United Arab Emirates",
  about: "Steel and metals trading for construction projects across the GCC.",
};

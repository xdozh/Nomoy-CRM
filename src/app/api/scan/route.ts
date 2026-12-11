import { NextResponse } from "next/server";
import { requireMember } from "@/lib/supabase/server";
import { createContactFromScan, extractAndStore, type ScanInput } from "@/lib/scan-server";

export const maxDuration = 60;

/**
 * POST /api/scan
 * body: { front, back?, event_id?, lat?, lng?, captured_at?, mode: "extract" | "create" }
 *  - extract: read the card, store photos, return fields for the review screen
 *  - create:  read the card and create the contact immediately (offline queue / bulk upload)
 */
export async function POST(req: Request) {
  try {
    const { supabase } = await requireMember();
    const body = (await req.json()) as ScanInput & { mode?: "extract" | "create" };
    if (!body.front || typeof body.front !== "string") {
      return NextResponse.json({ error: "Missing card photo" }, { status: 400 });
    }
    if (body.front.length > 8_000_000) {
      return NextResponse.json({ error: "Photo too large" }, { status: 413 });
    }
    if (body.mode === "create") {
      const result = await createContactFromScan(supabase, body);
      return NextResponse.json(result);
    }
    return NextResponse.json(await extractAndStore(supabase, body));
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("scan failed", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Scan failed" }, { status: 500 });
  }
}

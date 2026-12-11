/**
 * Bulk-import business card photos straight into Nomoy.
 *
 *   npm run import-cards -- <folder> --owner you@company.com [--event "Gitex 2026"]
 *
 * Every image in <folder> (jpg/png/heic/webp) is read by the AI and created as a contact
 * marked "needs review", owned by --owner. Front/back pairs: name files  x-front.jpg / x-back.jpg.
 * Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY (reads .env.local).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, extname, basename } from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { createContactFromScan } from "@/lib/scan-server";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1]?.startsWith("--") !== true);
const flag = (n: string) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const ownerEmail = flag("owner");
const eventName = flag("event");
if (!folder || !ownerEmail) {
  console.error('Usage: npm run import-cards -- <folder> --owner you@company.com [--event "Event name"]');
  process.exit(1);
}

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function toJpegB64(path: string) {
  const buf = await sharp(readFileSync(path)).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  return buf.toString("base64");
}

async function main() {
  const { data: owner } = await admin.from("profiles").select("id, full_name").eq("email", ownerEmail!.toLowerCase()).single();
  if (!owner) throw new Error(`No Nomoy user with email ${ownerEmail}. Sign in to the app once first.`);
  let eventId: string | null = null;
  if (eventName) {
    const { data: ev } = await admin.from("events").select("id").ilike("name", eventName).maybeSingle();
    eventId = ev?.id ?? (await admin.from("events").insert({ name: eventName, created_by: owner.id }).select("id").single()).data!.id;
  }
  const files = readdirSync(folder!).filter((f) => /\.(jpe?g|png|webp|heic|heif)$/i.test(f)).sort();
  const backs = new Set(files.filter((f) => /[-_ ]back\./i.test(f)));
  const fronts = files.filter((f) => !backs.has(f));
  console.log(`Importing ${fronts.length} card(s) for ${owner.full_name}${eventName ? ` · event "${eventName}"` : ""}`);
  let ok = 0;
  for (const [i, f] of fronts.entries()) {
    const stem = basename(f, extname(f)).replace(/[-_ ]front$/i, "");
    const back = files.find((b) => backs.has(b) && basename(b, extname(b)).replace(/[-_ ]back$/i, "") === stem);
    try {
      const res = await createContactFromScan(
        admin,
        { front: await toJpegB64(join(folder!, f)), back: back ? await toJpegB64(join(folder!, back)) : null, event_id: eventId },
        { source: "import", userId: owner.id },
      );
      ok++;
      const name = [res.fields.first_name, res.fields.last_name].filter(Boolean).join(" ") || res.fields.company;
      console.log(`  [${i + 1}/${fronts.length}] ✓ ${f} → ${name}${res.duplicates.length ? "  (possible duplicate)" : ""}`);
    } catch (e) {
      console.log(`  [${i + 1}/${fronts.length}] ✗ ${f}: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`Done: ${ok}/${fronts.length} imported. Review them in the app under Today → Check scanned cards.`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

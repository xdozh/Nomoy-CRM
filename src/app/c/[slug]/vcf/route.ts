import { after } from "next/server";
import { avatarUrl, getPublishedCard, logCardEvent } from "@/lib/cards";
import { buildVCard } from "@/lib/vcard";
import { cardUrl } from "@/lib/site";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPublishedCard(slug);
  if (!p) return new Response("Not found", { status: 404 });
  let photo: { b64: string; type: string } | null = null;
  const a = avatarUrl(p);
  if (a) {
    const r = await fetch(a).catch(() => null);
    if (r?.ok) photo = { b64: Buffer.from(await r.arrayBuffer()).toString("base64"), type: r.headers.get("content-type")?.includes("png") ? "PNG" : "JPEG" };
  }
  after(() => logCardEvent(p.id, new URL(req.url).searchParams.get("src"), "save"));
  const filename = (p.full_name || slug).replace(/[^\w ]/g, "").trim() || slug;
  return new Response(buildVCard(p, cardUrl(slug), photo), {
    headers: {
      "content-type": "text/vcard; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}.vcf"`,
    },
  });
}

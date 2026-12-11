import type { Profile } from "@/lib/types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");

export function buildVCard(p: Profile, url: string, photo?: { b64: string; type: string } | null) {
  const [first, ...rest] = (p.full_name ?? "").split(" ");
  const last = rest.join(" ");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(last)};${esc(first ?? "")};;;`,
    `FN:${esc(p.full_name ?? "")}`,
    p.company && `ORG:${esc(p.company)}`,
    p.title && `TITLE:${esc(p.title)}`,
    p.phone && `TEL;TYPE=CELL,VOICE:${p.phone}`,
    p.whatsapp && p.whatsapp !== p.phone && `TEL;TYPE=WHATSAPP:${p.whatsapp}`,
    `EMAIL;TYPE=WORK,INTERNET:${p.email}`,
    p.website && `URL:${p.website}`,
    p.linkedin && `X-SOCIALPROFILE;TYPE=linkedin:${p.linkedin}`,
    p.location && `ADR;TYPE=WORK:;;;${esc(p.location)};;;`,
    `NOTE:${esc(`Digital card: ${url}`)}`,
    photo && `PHOTO;ENCODING=b;TYPE=${photo.type}:${photo.b64}`,
    "END:VCARD",
  ].filter(Boolean);
  return lines.join("\r\n");
}

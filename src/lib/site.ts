/** Root domain for digital cards, e.g. "nomoy.co" → shourya.nomoy.co */
export const CARD_DOMAIN = process.env.NEXT_PUBLIC_CARD_DOMAIN || "nomoy.co";
/** Public URL of the app itself, e.g. https://app.nomoy.co */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
/** Subdomains that are never treated as a person's card. */
export const RESERVED_SUBDOMAINS = new Set(["app", "www", "api", "admin", "mail", "crm"]);

export function cardUrl(slug: string, src?: "qr" | "nfc") {
  const useSub = !!process.env.NEXT_PUBLIC_CARD_SUBDOMAINS && process.env.NEXT_PUBLIC_CARD_SUBDOMAINS !== "false";
  const base = useSub ? `https://${slug}.${CARD_DOMAIN}` : `${APP_URL}/c/${slug}`;
  return src ? `${base}${base.includes("?") ? "&" : "?"}src=${src}` : base;
}

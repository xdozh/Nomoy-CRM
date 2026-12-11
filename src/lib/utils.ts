import { clsx, type ClassValue } from "clsx";

export const cn = (...v: ClassValue[]) => clsx(v);

export function fullName(c: { first_name?: string | null; last_name?: string | null; company?: string | null; emails?: string[] }) {
  const n = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
  return n || c.company || c.emails?.[0] || "Unnamed";
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function daysSince(iso: string | null | undefined) {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function relativeDays(iso: string | null | undefined) {
  const d = daysSince(iso);
  if (d === null) return "Never";
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 30) return `${Math.floor(d / 7)} wk ago`;
  if (d < 365) return `${Math.floor(d / 30)} mo ago`;
  return `${Math.floor(d / 365)} yr ago`;
}

export function formatDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!iso) return "";
  const d = iso.length === 10 ? new Date(iso + "T00:00:00") : new Date(iso);
  return d.toLocaleDateString(undefined, opts);
}

export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

/** Digits-only phone for tel:/wa.me links. */
export function phoneDigits(p: string) {
  return p.replace(/[^\d+]/g, "");
}

export function normalizeUrl(u: string | null | undefined) {
  if (!u) return "";
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

/** Temperature of a relationship, by days since last touch. */
export function staleness(iso: string | null | undefined): "fresh" | "warm" | "cold" | "never" {
  const d = daysSince(iso);
  if (d === null) return "never";
  if (d <= 14) return "fresh";
  if (d <= 45) return "warm";
  return "cold";
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { LinkedinIcon } from "@/components/brand-icons";
import { avatarUrl, getPublishedCard, logCardEvent } from "@/lib/cards";
import { normalizeUrl, phoneDigits, initials } from "@/lib/utils";
import { ExchangeForm } from "./exchange-form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ src?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPublishedCard(slug);
  if (!p) return { title: "Card not found" };
  const title = `${p.full_name}${p.title ? ` — ${p.title}` : ""}`;
  return {
    title: { absolute: title },
    description: [p.title, p.company].filter(Boolean).join(", "),
    openGraph: { title, description: p.bio ?? p.company ?? "", images: avatarUrl(p) ? [avatarUrl(p)!] : [] },
    robots: { index: false },
  };
}

export default async function CardPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { src } = await searchParams;
  const p = await getPublishedCard(slug);
  if (!p) notFound();
  after(() => logCardEvent(p.id, src, "view"));
  const accent = p.card_accent || "#0A84FF";
  const avatar = avatarUrl(p);
  const wa = p.whatsapp || p.phone;
  const actions = [
    p.phone && { label: "Call", href: `tel:${phoneDigits(p.phone)}`, icon: Phone },
    wa && { label: "WhatsApp", href: `https://wa.me/${phoneDigits(wa).replace("+", "")}`, icon: MessageCircle },
    { label: "Email", href: `mailto:${p.email}`, icon: Mail },
    p.website && { label: "Website", href: normalizeUrl(p.website), icon: Globe },
  ].filter(Boolean) as { label: string; href: string; icon: typeof Phone }[];

  return (
    <div className="min-h-screen bg-black text-white">
      <div
        className="pointer-events-none fixed inset-0"
        style={{ background: `radial-gradient(90% 55% at 50% -5%, ${accent}55 0%, transparent 65%)` }}
      />
      <main className="relative mx-auto flex min-h-screen max-w-md flex-col px-6 pb-12 pt-[calc(env(safe-area-inset-top)+40px)]">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.35em] text-white/50">
          <span>{p.company || "Nomoy"}</span>
          <span className="tracking-[0.2em]">Digital card</span>
        </div>

        <div className="mt-12">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="size-28 rounded-full object-cover ring-1 ring-white/15" />
          ) : (
            <div className="flex size-28 items-center justify-center rounded-full text-[40px] font-bold" style={{ background: accent }}>
              {initials(p.full_name ?? "")}
            </div>
          )}
          <h1 className="mt-6 text-[42px] font-bold leading-[1.02] tracking-tight">{p.full_name}</h1>
          {p.title && <div className="mt-2 text-[17px] text-white/70">{p.title}</div>}
          {p.company && <div className="text-[17px] font-semibold" style={{ color: accent }}>{p.company}</div>}
          {p.location && (
            <div className="mt-3 flex items-center gap-1.5 text-[14px] text-white/50">
              <MapPin className="size-4" /> {p.location}
            </div>
          )}
          {p.bio && <p className="mt-5 text-[16px] leading-relaxed text-white/75">{p.bio}</p>}
        </div>

        <a
          href={`/c/${p.slug}/vcf${src ? `?src=${src}` : ""}`}
          className="mt-10 flex h-[56px] items-center justify-center rounded-[16px] bg-white text-[17px] font-semibold text-black active:opacity-80"
        >
          Save contact
        </a>

        <div className="mt-3 grid grid-cols-4 gap-2">
          {actions.map((a) => (
            <a
              key={a.label}
              href={a.href}
              target={a.href.startsWith("http") ? "_blank" : undefined}
              className="flex flex-col items-center gap-1.5 rounded-[14px] bg-white/[0.07] py-3.5 text-white ring-1 ring-white/10 active:bg-white/15"
            >
              <a.icon className="size-[22px]" />
              <span className="text-[11px] font-medium text-white/70">{a.label}</span>
            </a>
          ))}
        </div>

        {p.linkedin && (
          <a href={normalizeUrl(p.linkedin)} target="_blank" className="mt-2 flex items-center justify-center gap-2 rounded-[14px] bg-white/[0.07] py-3.5 text-[15px] font-medium ring-1 ring-white/10">
            <LinkedinIcon className="size-5" /> LinkedIn
          </a>
        )}

        <div className="mt-12 border-t border-white/10 pt-8">
          <div className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/50">Exchange</div>
          <h2 className="mt-2 text-[24px] font-bold tracking-tight">Share your details with {p.full_name?.split(" ")[0]}</h2>
          <ExchangeForm slug={p.slug!} src={src} accent={accent} />
        </div>

        <div className="mt-auto pt-14 text-center text-[11px] uppercase tracking-[0.3em] text-white/30">Nomoy</div>
      </main>
    </div>
  );
}

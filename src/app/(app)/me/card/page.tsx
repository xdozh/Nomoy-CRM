"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, ExternalLink, Nfc, Share } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { cardUrl } from "@/lib/site";
import { compressImage } from "@/lib/image";
import type { Profile } from "@/lib/types";
import { useProfile } from "@/components/app-shell";
import { Avatar, Button, Field, Group, Page, Row, Segmented, Sheet, TextArea, toast } from "@/components/ui";

const ACCENTS = ["#0A84FF", "#30D158", "#FF9F0A", "#FF375F", "#BF5AF2", "#64D2FF", "#FFFFFF"];

declare global {
  interface Window {
    NDEFReader?: new () => { write: (msg: { records: { recordType: string; data: string }[] }) => Promise<void> };
  }
}

export default function CardEditorPage() {
  const me = useProfile();
  const sb = supabaseBrowser();
  const [p, setP] = useState<Profile>(me);
  const [saving, setSaving] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [nfcOpen, setNfcOpen] = useState(false);
  const [tab, setTab] = useState<"share" | "edit">(me.card_published ? "share" : "edit");
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: stats } = useData("card:stats", async () => {
    const rows = must(
      await sb.from("card_views").select("source, action").eq("profile_id", me.id).gte("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString()),
    ) as { source: string; action: string }[];
    const n = (f: (r: { source: string; action: string }) => boolean) => rows.filter(f).length;
    return { views: n((r) => r.action === "view"), qr: n((r) => r.action === "view" && r.source === "qr"), nfc: n((r) => r.action === "view" && r.source === "nfc"), saves: n((r) => r.action === "save"), exchanges: n((r) => r.action === "exchange") };
  });

  const url = p.slug ? cardUrl(p.slug) : null;
  useEffect(() => {
    if (!p.slug) return setQr(null);
    void QRCode.toDataURL(cardUrl(p.slug, "qr"), { width: 720, margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } }).then(setQr);
  }, [p.slug]);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP({ ...p, [k]: v });
  const avatar = p.avatar_path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${p.avatar_path}` : null;

  async function save(publish?: boolean) {
    const slug = (p.slug ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!slug || slug.length < 2) return toast("Pick a card name (letters/numbers, at least 2)");
    setSaving(true);
    const patch = {
      full_name: p.full_name, title: p.title, company: p.company, phone: p.phone, whatsapp: p.whatsapp, website: p.website,
      linkedin: p.linkedin, location: p.location, bio: p.bio, slug, card_accent: p.card_accent,
      card_published: publish ?? p.card_published,
    };
    const { error } = await sb.from("profiles").update(patch).eq("id", me.id);
    setSaving(false);
    if (error) return toast(error.message.includes("duplicate") ? "That card name is taken" : error.message);
    setP({ ...p, ...patch });
    toast(publish ? "Card is live" : "Saved");
    if (publish) setTab("share");
  }

  async function uploadAvatar(f: File) {
    const b64 = await compressImage(f, 600, 0.85);
    const path = `${me.id}/${Date.now()}.jpg`;
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const { error } = await sb.storage.from("avatars").upload(path, bytes, { contentType: "image/jpeg", upsert: true });
    if (error) return toast(error.message);
    await sb.from("profiles").update({ avatar_path: path }).eq("id", me.id);
    set("avatar_path", path);
    toast("Photo updated");
  }

  async function writeNfc() {
    if (!window.NDEFReader || !p.slug) return;
    try {
      const reader = new window.NDEFReader();
      toast("Hold the NFC tag to the back of your phone…");
      await reader.write({ records: [{ recordType: "url", data: cardUrl(p.slug, "nfc") }] });
      toast("NFC tag written ✓");
    } catch (e) {
      toast(e instanceof Error ? e.message : "NFC write failed");
    }
  }

  return (
    <Page title="My card" back="/me">
      <div className="mt-2">
        <Segmented value={tab} onChange={setTab} options={[{ value: "share", label: "Share" }, { value: "edit", label: "Edit" }]} />
      </div>

      {tab === "share" && (
        <>
          {!p.card_published || !url ? (
            <div className="mt-6 rounded-[14px] bg-elevated p-5 text-center">
              <div className="text-[17px] font-semibold">Your card isn&apos;t live yet</div>
              <p className="mt-1 text-[15px] text-label-2">Fill in your details and publish it.</p>
              <Button className="mt-4" onClick={() => setTab("edit")}>Set up card</Button>
            </div>
          ) : (
            <>
              <div className="mt-5 overflow-hidden rounded-[22px] bg-black p-6 text-white shadow-xl">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.3em] text-white/50">
                  <span>{p.company}</span>
                  <span>Scan to connect</span>
                </div>
                <div className="mt-5 flex items-center gap-4">
                  <Avatar name={p.full_name ?? ""} src={avatar} size={56} />
                  <div className="min-w-0">
                    <div className="truncate text-[22px] font-bold tracking-tight">{p.full_name}</div>
                    <div className="truncate text-[14px] text-white/60">{p.title}</div>
                  </div>
                </div>
                {qr && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr} alt="QR code for your card" className="mx-auto mt-6 w-full max-w-[260px] rounded-[16px] bg-white p-3" />
                )}
                <div className="mt-4 truncate text-center text-[14px] text-white/60">{url.replace(/^https?:\/\//, "")}</div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    if (navigator.share) await navigator.share({ title: p.full_name ?? "My card", url }).catch(() => {});
                    else {
                      await navigator.clipboard.writeText(url);
                      toast("Link copied");
                    }
                  }}
                >
                  <Share className="size-5" /> Share link
                </Button>
                <Button variant="secondary" onClick={() => setNfcOpen(true)}>
                  <Nfc className="size-5" /> NFC
                </Button>
              </div>

              <Group>
                <Row onClick={async () => { await navigator.clipboard.writeText(url); toast("Copied"); }} icon={<Copy className="size-5 text-tint" />} title="Copy link" chevron={false} />
                <Row onClick={() => window.open(url, "_blank")} icon={<ExternalLink className="size-5 text-tint" />} title="Open my card" chevron={false} />
                {qr && (
                  <Row
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = qr;
                      a.download = `${p.slug}-qr.png`;
                      a.click();
                    }}
                    icon={<Download className="size-5 text-tint" />}
                    title="Download QR (for printing)"
                    chevron={false}
                  />
                )}
              </Group>

              {stats && (
                <Group title="Last 30 days">
                  <div className="grid grid-cols-4 divide-x divide-separator py-3 text-center">
                    {[
                      ["Views", stats.views],
                      ["QR", stats.qr],
                      ["NFC", stats.nfc],
                      ["Saved", stats.saves],
                    ].map(([l, v]) => (
                      <div key={l as string}>
                        <div className="text-[22px] font-bold">{v}</div>
                        <div className="text-[12px] text-label-2">{l}</div>
                      </div>
                    ))}
                  </div>
                  <Row title="People who shared their details" detail={stats.exchanges} />
                </Group>
              )}
            </>
          )}
        </>
      )}

      {tab === "edit" && (
        <>
          <div className="mt-5 flex flex-col items-center">
            <button onClick={() => fileRef.current?.click()} className="press">
              <Avatar name={p.full_name ?? ""} src={avatar} size={88} />
            </button>
            <button onClick={() => fileRef.current?.click()} className="mt-2 text-[15px] text-tint">{avatar ? "Change photo" : "Add photo"}</button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
          </div>
          <Group title="Card address" footer={p.slug ? `Your card: ${cardUrl(p.slug.toLowerCase()).replace(/^https?:\/\//, "")}` : "e.g. shourya → shourya.nomoy.co"}>
            <Field label="Name" placeholder="shourya" autoCapitalize="off" value={p.slug ?? ""} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} />
          </Group>
          <Group>
            <Field label="Full name" value={p.full_name ?? ""} onChange={(e) => set("full_name", e.target.value)} />
            <Field label="Title" placeholder="COO & Co-founder" value={p.title ?? ""} onChange={(e) => set("title", e.target.value)} />
            <Field label="Company" value={p.company ?? ""} onChange={(e) => set("company", e.target.value)} />
            <Field label="Location" placeholder="Dubai, UAE" value={p.location ?? ""} onChange={(e) => set("location", e.target.value)} />
          </Group>
          <Group>
            <Field label="Phone" type="tel" placeholder="+971 …" value={p.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
            <Field label="WhatsApp" type="tel" placeholder="Same as phone" value={p.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} />
            <Field label="Website" placeholder="nomoy.co" autoCapitalize="off" value={p.website ?? ""} onChange={(e) => set("website", e.target.value)} />
            <Field label="LinkedIn" placeholder="linkedin.com/in/…" autoCapitalize="off" value={p.linkedin ?? ""} onChange={(e) => set("linkedin", e.target.value)} />
          </Group>
          <Group>
            <TextArea label="About" placeholder="One or two lines about you / what you do" value={p.bio ?? ""} onChange={(e) => set("bio", e.target.value)} />
          </Group>
          <Group title="Accent colour">
            <div className="flex gap-3 px-4 py-3">
              {ACCENTS.map((c) => (
                <button
                  key={c}
                  onClick={() => set("card_accent", c)}
                  className="size-9 rounded-full ring-offset-2 ring-offset-elevated"
                  style={{ background: c, boxShadow: p.card_accent === c ? `0 0 0 2px var(--bg-elevated), 0 0 0 4px ${c === "#FFFFFF" ? "#8e8e93" : c}` : "inset 0 0 0 1px rgba(0,0,0,.1)" }}
                  aria-label={c}
                />
              ))}
            </div>
          </Group>
          <div className="mt-6 grid gap-3">
            {p.card_published ? (
              <>
                <Button loading={saving} onClick={() => save()}>Save changes</Button>
                <Button variant="destructive" disabled={saving} onClick={() => save(false)}>Take card offline</Button>
              </>
            ) : (
              <Button loading={saving} onClick={() => save(true)}>Publish my card</Button>
            )}
          </div>
        </>
      )}

      <Sheet open={nfcOpen} onClose={() => setNfcOpen(false)} title="NFC card">
        <div className="space-y-4 pt-2 text-[15px]">
          <p>
            Put your card link on an NFC sticker or NFC business card (NTAG213/215/216). Anyone who taps it with their phone
            (iPhone XS or newer, any NFC Android) opens your card — no app needed.
          </p>
          {typeof window !== "undefined" && window.NDEFReader ? (
            <Button className="w-full" onClick={writeNfc}>
              <Nfc className="size-5" /> Write to NFC tag now
            </Button>
          ) : (
            <div className="rounded-[12px] bg-elevated p-4">
              <div className="font-semibold">On iPhone</div>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-label-2">
                <li>Install the free app <b>NFC Tools</b>.</li>
                <li>Write → Add a record → URL.</li>
                <li>Paste the link below, then Write and hold the tag to the top of your iPhone.</li>
              </ol>
              <div className="mt-3 font-semibold">On Android</div>
              <p className="text-label-2">Open Nomoy in Chrome and tap “Write to NFC tag” here.</p>
            </div>
          )}
          {p.slug && (
            <Button
              variant="secondary"
              className="w-full"
              onClick={async () => {
                await navigator.clipboard.writeText(cardUrl(p.slug!, "nfc"));
                toast("NFC link copied");
              }}
            >
              <Copy className="size-5" /> Copy NFC link
            </Button>
          )}
          <p className="text-[13px] text-label-2">The NFC link carries a tag so you can see NFC taps separately in your stats.</p>
        </div>
      </Sheet>
    </Page>
  );
}

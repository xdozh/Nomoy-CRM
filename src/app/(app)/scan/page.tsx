"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, FlipHorizontal, ImagePlus, Loader2, RotateCcw, Sparkles, Zap } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { compressImage, getPosition } from "@/lib/image";
import { createContact } from "@/lib/contacts";
import { must, useData } from "@/lib/use-data";
import { fullName } from "@/lib/utils";
import type { CardFields, EventRow } from "@/lib/types";
import { ContactForm, emptyDraft, type ContactDraft } from "@/components/contact-form";
import { enqueueScan, retryAll, removeQueued, useScanQueue } from "@/components/offline-queue";
import { Badge, Button, Group, Page, Row, Segmented, TextArea, toast } from "@/components/ui";

type Stage = "capture" | "back" | "reading" | "review";
type Dup = { id: string; first_name: string | null; last_name: string | null; company: string | null; emails: string[] };

const EVENT_KEY = "nomoy:active-event";
const MODE_KEY = "nomoy:scan-mode";

export default function ScanPage() {
  const router = useRouter();
  const sb = supabaseBrowser();
  const queue = useScanQueue();
  const { data: events } = useData("events:list", async () =>
    must(await sb.from("events").select("*").order("starts_on", { ascending: false, nullsFirst: false })) as EventRow[],
  );

  const [eventId, setEventId] = useState<string>("");
  const [mode, setMode] = useState<"review" | "quick">("review");
  useEffect(() => {
    setEventId(localStorage.getItem(EVENT_KEY) ?? "");
    setMode((localStorage.getItem(MODE_KEY) as "review" | "quick") ?? "review");
  }, []);
  const pickEvent = (v: string) => {
    setEventId(v);
    localStorage.setItem(EVENT_KEY, v);
  };
  const pickMode = (v: "review" | "quick") => {
    setMode(v);
    localStorage.setItem(MODE_KEY, v);
  };

  const [stage, setStage] = useState<Stage>("capture");
  const [front, setFront] = useState<string | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const [draft, setDraft] = useState<ContactDraft>(emptyDraft());
  const [paths, setPaths] = useState<{ front: string | null; back: string | null }>({ front: null, back: null });
  const [dups, setDups] = useState<Dup[]>([]);
  const [note, setNote] = useState("");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const frontInput = useRef<HTMLInputElement>(null);
  const backInput = useRef<HTMLInputElement>(null);
  const bulkInput = useRef<HTMLInputElement>(null);

  function reset() {
    setStage("capture");
    setFront(null);
    setBack(null);
    setDraft(emptyDraft());
    setPaths({ front: null, back: null });
    setDups([]);
    setNote("");
    setError(null);
  }

  async function onFront(file: File | undefined) {
    if (!file) return;
    setError(null);
    const b64 = await compressImage(file);
    setFront(b64);
    void getPosition().then(setPos);
    if (mode === "quick") {
      await enqueue(b64, null);
      return;
    }
    setStage("back");
  }

  async function enqueue(f: string, b: string | null) {
    const p = pos ?? (await getPosition(1500));
    await enqueueScan({ front: f, back: b, event_id: eventId || null, lat: p?.lat ?? null, lng: p?.lng ?? null, captured_at: new Date().toISOString() });
    setCount((n) => n + 1);
    if (navigator.vibrate) navigator.vibrate(15);
    toast(navigator.onLine ? "Card queued — reading in background" : "Saved offline — will upload later");
    reset();
  }

  async function read(f: string, b: string | null) {
    if (!navigator.onLine) {
      await enqueue(f, b);
      return;
    }
    setStage("reading");
    try {
      const r = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ front: f, back: b, mode: "extract" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Could not read card");
      const fields = j.fields as CardFields;
      setDraft({
        ...emptyDraft(),
        ...fields,
        emails: fields.emails.length ? fields.emails : [""],
        phones: fields.phones.length ? fields.phones : [""],
        event_id: eventId || null,
      });
      setPaths({ front: j.frontPath, back: j.backPath });
      setDups(j.duplicates ?? []);
      setStage("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read card");
      setStage("back");
    }
  }

  async function save(next: boolean) {
    setSaving(true);
    try {
      let geo: { lat: number; lng: number } | null = null;
      const q = [draft.address, draft.city, draft.country].filter(Boolean).join(", ");
      if (q) geo = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => null);
      const ev = events?.find((e) => e.id === draft.event_id);
      const id = await createContact(
        draft,
        {
          source: "scan",
          card_front_path: paths.front,
          card_back_path: paths.back,
          met_at: new Date().toISOString(),
          met_lat: pos?.lat ?? null,
          met_lng: pos?.lng ?? null,
          lat: geo?.lat ?? null,
          lng: geo?.lng ?? null,
        },
        { note, metSummary: ev ? `Met at ${ev.name}` : "Met in person — card scanned" },
      );
      setCount((n) => n + 1);
      toast(`Saved ${fullName(draft)}`);
      if (next) {
        reset();
        setTimeout(() => frontInput.current?.click(), 250);
      } else router.push(`/contacts/${id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function onBulk(files: FileList | null) {
    if (!files?.length) return;
    toast(`Adding ${files.length} card photo${files.length > 1 ? "s" : ""}…`);
    for (const f of Array.from(files)) {
      const b64 = await compressImage(f);
      await enqueueScan({ front: b64, back: null, event_id: eventId || null, captured_at: new Date(f.lastModified || Date.now()).toISOString() });
    }
    toast(`${files.length} cards queued — they'll appear in Today → Check scanned cards`);
  }

  const activeEvent = events?.find((e) => e.id === eventId);

  return (
    <Page
      title={stage === "review" ? "Check details" : "Scan"}
      subtitle={count > 0 ? `${count} card${count > 1 ? "s" : ""} this session` : activeEvent ? `At ${activeEvent.name}` : undefined}
      action={stage !== "capture" && <button onClick={reset} className="text-[17px] text-tint">Cancel</button>}
    >
      <input ref={frontInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void onFront(e.target.files?.[0]); e.target.value = ""; }} />
      <input
        ref={backInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f || !front) return;
          const b = await compressImage(f);
          setBack(b);
          void read(front, b);
        }}
      />
      <input ref={bulkInput} type="file" accept="image/*" multiple hidden onChange={(e) => { void onBulk(e.target.files); e.target.value = ""; }} />

      {stage === "capture" && (
        <>
          <Group title="I'm at">
            <label className="flex min-h-11 items-center gap-3 pl-4">
              <select value={eventId} onChange={(e) => pickEvent(e.target.value)} className="min-w-0 flex-1 appearance-none bg-transparent py-2.5 pr-4 text-[17px] outline-none">
                <option value="">No event (general)</option>
                {events?.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
              <Link href="/events?new=1" className="pr-4 text-[15px] text-tint">New</Link>
            </label>
          </Group>

          <div className="mt-6">
            <Segmented
              value={mode}
              onChange={pickMode}
              options={[
                { value: "review", label: "Review each card" },
                { value: "quick", label: "Rapid fire (batch)" },
              ]}
            />
            <p className="mt-2 px-1 text-[13px] text-label-2">
              {mode === "review"
                ? "Snap → check the details → add a note. Best for a few cards."
                : "Snap, snap, snap. Cards are read in the background and land in Today for a quick check later. Works offline."}
            </p>
          </div>

          <button
            onClick={() => frontInput.current?.click()}
            className="press mt-6 flex aspect-[1.6] w-full flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-tint/40 bg-tint/5 text-tint"
          >
            <div className="flex size-20 items-center justify-center rounded-full bg-tint text-white shadow-xl shadow-tint/30">
              {mode === "quick" ? <Zap className="size-9" /> : <Camera className="size-9" />}
            </div>
            <div className="mt-4 text-[20px] font-semibold">Tap to scan a card</div>
            <div className="text-[14px] text-label-2">Fill the frame with the card, good light</div>
          </button>

          <Button variant="secondary" className="mt-3 w-full" onClick={() => bulkInput.current?.click()}>
            <ImagePlus className="size-5" /> Upload card photos
          </Button>

          {queue.length > 0 && (
            <Group title={`Uploading · ${queue.length}`} footer={navigator.onLine ? "Reading cards in the background…" : "You're offline. Cards upload automatically when you're back online."}>
              {queue.map((q) => (
                <Row
                  key={q.id}
                  icon={
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`data:image/jpeg;base64,${q.front}`} alt="" className="h-9 w-14 rounded object-cover" />
                  }
                  title={q.error ? "Failed — will retry" : "Waiting…"}
                  subtitle={q.error ?? new Date(q.captured_at).toLocaleTimeString()}
                  detail={q.error ? <button onClick={() => removeQueued(q.id)} className="text-red">Remove</button> : <Loader2 className="size-4 animate-spin" />}
                />
              ))}
              {queue.some((q) => q.error) && <Row onClick={() => retryAll()} title={<span className="text-tint">Retry all</span>} />}
            </Group>
          )}
        </>
      )}

      {stage === "back" && front && (
        <div className="mt-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/jpeg;base64,${front}`} alt="Card front" className="w-full rounded-[16px] object-cover shadow-md" />
          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-[12px] bg-red/10 px-4 py-3 text-[15px] text-red">
              <AlertTriangle className="size-5 shrink-0" /> {error}
            </div>
          )}
          <Button className="mt-5 w-full" onClick={() => read(front, back)}>
            <Sparkles className="size-5" /> Read card
          </Button>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => backInput.current?.click()}>
              <FlipHorizontal className="size-5" /> Add back
            </Button>
            <Button variant="secondary" onClick={() => frontInput.current?.click()}>
              <RotateCcw className="size-5" /> Retake
            </Button>
          </div>
        </div>
      )}

      {stage === "reading" && (
        <div className="mt-4">
          <div className="relative overflow-hidden rounded-[16px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/jpeg;base64,${front}`} alt="" className="w-full object-cover opacity-60" />
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 text-white">
              <Sparkles className="size-10 animate-pulse" />
              <div className="mt-2 text-[17px] font-semibold">Reading card…</div>
            </div>
          </div>
        </div>
      )}

      {stage === "review" && (
        <div>
          {front && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`data:image/jpeg;base64,${front}`} alt="" className="mt-2 max-h-44 w-full rounded-[14px] object-cover" />
          )}
          {dups.length > 0 && (
            <Group title={<span className="text-orange">Possibly already saved</span>}>
              {dups.map((d) => (
                <Row key={d.id} href={`/contacts/${d.id}`} icon={<AlertTriangle className="size-5 text-orange" />} title={fullName(d)} subtitle={d.company ?? d.emails[0]} />
              ))}
            </Group>
          )}
          <Group title="What did you talk about?">
            <TextArea placeholder="Interested in…, follow up about…" value={note} onChange={(e) => setNote(e.target.value)} />
          </Group>
          <ContactForm value={draft} onChange={setDraft} events={events} />
          <div className="mt-6 grid gap-3">
            <Button loading={saving} onClick={() => save(true)}>
              <CheckCircle2 className="size-5" /> Save & scan next
            </Button>
            <Button variant="secondary" disabled={saving} onClick={() => save(false)}>
              Save & open contact
            </Button>
          </div>
          <p className="mt-3 text-center text-[13px] text-label-2">
            {draft.event_id ? <Badge tone="blue">Tagged to event</Badge> : null}
          </p>
        </div>
      )}
    </Page>
  );
}

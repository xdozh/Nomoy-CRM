"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase, Calendar, CheckCircle2, Globe, Mail, MapPin, MessageCircle, MessageSquareText, Package,
  Phone, PhoneCall, Plus, Users, CalendarDays,
} from "lucide-react";
import { LinkedinIcon } from "@/components/brand-icons";
import { supabaseBrowser } from "@/lib/supabase/client";
import { signedCardUrl } from "@/lib/contacts";
import { invalidate, must, useData } from "@/lib/use-data";
import { cn, formatDate, fullName, normalizeUrl, phoneDigits, relativeDays, staleness, todayISO } from "@/lib/utils";
import type { Contact, EventRow, Interaction, InteractionType, Profile, Task } from "@/lib/types";
import { TaskRow } from "@/components/rows";
import { Avatar, Badge, Button, Field, Group, Loading, Page, Row, Segmented, Sheet, TextArea, toast } from "@/components/ui";

const TYPE_META: Record<InteractionType, { label: string; icon: typeof Phone; color: string }> = {
  note: { label: "Note", icon: MessageSquareText, color: "#8e8e93" },
  met: { label: "Met", icon: Users, color: "#34c759" },
  call: { label: "Call", icon: PhoneCall, color: "#0a84ff" },
  email: { label: "Email", icon: Mail, color: "#5e5ce6" },
  meeting: { label: "Meeting", icon: Calendar, color: "#ff9500" },
  whatsapp: { label: "WhatsApp", icon: MessageCircle, color: "#25d366" },
};

export default function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const sb = supabaseBrowser();
  const { data, loading, reload } = useData(`contact:${id}`, async () => {
    const [c, i, t, team] = await Promise.all([
      sb.from("contacts").select("*, event:events(*)").eq("id", id).single(),
      sb.from("interactions").select("*").eq("contact_id", id).order("occurred_at", { ascending: false }),
      sb.from("tasks").select("*").eq("contact_id", id).order("done_at", { ascending: true, nullsFirst: true }).order("due_on", { ascending: true }),
      sb.from("profiles").select("id, full_name"),
    ]);
    return {
      contact: must(c) as Contact & { event: EventRow | null },
      interactions: must(i) as Interaction[],
      tasks: must(t) as Task[],
      team: Object.fromEntries((must(team) as Pick<Profile, "id" | "full_name">[]).map((p) => [p.id, p.full_name])),
    };
  });
  const [cardUrls, setCardUrls] = useState<(string | null)[]>([]);
  const [logOpen, setLogOpen] = useState<InteractionType | null>(null);
  const [taskOpen, setTaskOpen] = useState<"follow_up" | "to_send" | null>(null);

  useEffect(() => {
    if (!data?.contact) return;
    void Promise.all([signedCardUrl(data.contact.card_front_path), signedCardUrl(data.contact.card_back_path)]).then(setCardUrls);
  }, [data?.contact]);

  if (loading || !data) return <Page title="" back="/contacts"><Loading /></Page>;
  const c = data.contact;
  const name = fullName(c);
  const st = staleness(c.last_contacted_at);
  const openTasks = data.tasks.filter((t) => !t.done_at);
  const doneTasks = data.tasks.filter((t) => t.done_at);

  async function confirmReview() {
    await sb.from("contacts").update({ needs_review: false, tags: c.tags.filter((t) => t !== "possible-duplicate") }).eq("id", id);
    invalidate("contacts");
    invalidate("today");
    void reload();
    toast("Confirmed");
  }

  const phone = c.phones[0];
  const email = c.emails[0];

  return (
    <Page
      title={name}
      compact
      back
      action={<Link href={`/contacts/${id}/edit`} className="text-[17px] text-tint">Edit</Link>}
    >
      {/* Header */}
      <div className="flex flex-col items-center pt-2 text-center">
        <Avatar name={name} size={84} />
        <div className="mt-3 text-[26px] font-bold leading-tight tracking-tight">{name}</div>
        <div className="text-[15px] text-label-2">{[c.title, c.company].filter(Boolean).join(" · ")}</div>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          <Badge tone={st === "fresh" ? "green" : st === "warm" ? "orange" : st === "cold" ? "red" : "gray"}>
            Last contact: {relativeDays(c.last_contacted_at)}
          </Badge>
          {c.event && <Badge tone="blue">{c.event.name}</Badge>}
          {c.tags.map((t) => <Badge key={t}>#{t}</Badge>)}
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-5 grid grid-cols-4 gap-2">
        {[
          { label: "Call", icon: Phone, href: phone ? `tel:${phoneDigits(phone)}` : undefined, log: "call" as const },
          { label: "WhatsApp", icon: MessageCircle, href: phone ? `https://wa.me/${phoneDigits(phone).replace("+", "")}` : undefined, log: "whatsapp" as const },
          { label: "Email", icon: Mail, href: email ? `mailto:${email}` : undefined, log: "email" as const },
          { label: "Log", icon: Plus, onClick: () => setLogOpen("note") },
        ].map((a) => {
          const cls = "press flex flex-col items-center gap-1 rounded-[12px] bg-elevated py-2.5 text-tint";
          const inner = (
            <>
              <a.icon className="size-[22px]" />
              <span className="text-[12px] font-medium">{a.label}</span>
            </>
          );
          if (a.onClick) return <button key={a.label} className={cls} onClick={a.onClick}>{inner}</button>;
          if (!a.href) return <div key={a.label} className={cn(cls, "opacity-35")}>{inner}</div>;
          return (
            <a
              key={a.label}
              href={a.href}
              target={a.href.startsWith("http") ? "_blank" : undefined}
              className={cls}
              onClick={() => setTimeout(() => setLogOpen(a.log!), 800)}
            >
              {inner}
            </a>
          );
        })}
      </div>

      {c.needs_review && (
        <div className="mt-4 flex items-center gap-3 rounded-[12px] bg-tint/10 px-4 py-3">
          <div className="flex-1 text-[15px]">
            Scanned automatically{c.tags.includes("possible-duplicate") ? " · might be a duplicate" : ""}. Check the details are right.
          </div>
          <Link href={`/contacts/${id}/edit`} className="text-[15px] font-semibold text-tint">Edit</Link>
          <button onClick={confirmReview} className="text-[15px] font-semibold text-tint">Looks good</button>
        </div>
      )}

      {/* Next step */}
      <Group title="Next step">
        {openTasks.length ? openTasks.map((t) => <TaskRow key={t.id} task={t} showContact={false} />) : (
          <div className="px-4 py-3 text-[15px] text-label-2">No next step planned.</div>
        )}
        <div className="grid grid-cols-2 border-t border-separator">
          <button onClick={() => setTaskOpen("follow_up")} className="flex items-center justify-center gap-1.5 py-2.5 text-[15px] text-tint active:bg-fill">
            <CheckCircle2 className="size-4" /> Follow-up
          </button>
          <button onClick={() => setTaskOpen("to_send")} className="flex items-center justify-center gap-1.5 border-l border-separator py-2.5 text-[15px] text-tint active:bg-fill">
            <Package className="size-4" /> To send
          </button>
        </div>
      </Group>

      {c.about && (
        <Group title="Who they are">
          <p className="whitespace-pre-wrap px-4 py-3 text-[17px]">{c.about}</p>
        </Group>
      )}

      {/* Timeline */}
      <Group title="History">
        {data.interactions.length === 0 && <div className="px-4 py-3 text-[15px] text-label-2">Nothing logged yet.</div>}
        {data.interactions.map((it) => {
          const m = TYPE_META[it.type];
          return (
            <div key={it.id} className="group flex gap-3 pl-4">
              <div className="pt-3">
                <div className="flex size-7 items-center justify-center rounded-full" style={{ background: `${m.color}22`, color: m.color }}>
                  <m.icon className="size-4" />
                </div>
              </div>
              <div className="min-w-0 flex-1 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
                <div className="whitespace-pre-wrap text-[16px]">{it.summary}</div>
                {it.body && <div className="mt-0.5 line-clamp-3 text-[14px] text-label-2">{it.body}</div>}
                <div className="mt-0.5 text-[13px] text-label-2">
                  {m.label} · {formatDate(it.occurred_at, { day: "numeric", month: "short", year: "numeric" })}
                  {it.author_id && data.team[it.author_id] ? ` · ${data.team[it.author_id]}` : ""}
                </div>
              </div>
            </div>
          );
        })}
        <button onClick={() => setLogOpen("note")} className="flex w-full items-center gap-2 border-t border-separator px-4 py-2.5 text-[15px] text-tint active:bg-fill">
          <Plus className="size-4" /> Add note or interaction
        </button>
      </Group>

      {/* Details */}
      <Group title="Details">
        {c.phones.map((p) => <Row key={p} icon={<Phone className="size-5 text-tint" />} title={<a href={`tel:${phoneDigits(p)}`} className="text-tint">{p}</a>} />)}
        {c.emails.map((e) => <Row key={e} icon={<Mail className="size-5 text-tint" />} title={<a href={`mailto:${e}`} className="text-tint">{e}</a>} />)}
        {c.website && <Row icon={<Globe className="size-5 text-tint" />} title={<a href={normalizeUrl(c.website)} target="_blank" className="text-tint">{c.website}</a>} />}
        {c.linkedin && <Row icon={<LinkedinIcon className="size-5 text-tint" />} title={<a href={normalizeUrl(c.linkedin)} target="_blank" className="text-tint">LinkedIn</a>} />}
        {(c.address || c.city || c.country) && (
          <Row
            icon={<MapPin className="size-5 text-tint" />}
            title={<a href={`https://maps.google.com/?q=${encodeURIComponent(c.lat && c.lng ? `${c.lat},${c.lng}` : [c.address, c.city, c.country].filter(Boolean).join(", "))}`} target="_blank" className="text-tint whitespace-normal">{[c.address, c.city, c.country].filter(Boolean).join(", ")}</a>}
          />
        )}
        {c.company && <Row icon={<Briefcase className="size-5 text-label-2" />} title={c.company} subtitle={c.title} />}
        {c.event && <Row href={`/events/${c.event.id}`} icon={<CalendarDays className="size-5 text-label-2" />} title={`Met at ${c.event.name}`} subtitle={formatDate(c.met_at)} />}
        {c.met_lat && c.met_lng && (
          <Row icon={<MapPin className="size-5 text-label-2" />} title={<a href={`https://maps.google.com/?q=${c.met_lat},${c.met_lng}`} target="_blank" className="text-tint">Where you scanned the card</a>} />
        )}
      </Group>

      {(cardUrls[0] || cardUrls[1]) && (
        <Group title="Business card">
          <div className="grid gap-2 p-2">
            {cardUrls.filter(Boolean).map((u) => (
              <a key={u} href={u!} target="_blank">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u!} alt="Business card" className="w-full rounded-[8px]" />
              </a>
            ))}
          </div>
        </Group>
      )}

      {doneTasks.length > 0 && (
        <Group title="Done">
          {doneTasks.map((t) => <TaskRow key={t.id} task={t} showContact={false} />)}
        </Group>
      )}

      <p className="mt-6 text-center text-[13px] text-label-3">
        Added {formatDate(c.created_at)} · {c.source}
        {c.created_by && data.team[c.created_by] ? ` · by ${data.team[c.created_by]}` : ""}
      </p>
      <Button
        variant="destructive"
        className="mt-4 w-full"
        onClick={async () => {
          if (!confirm(`Delete ${name}? This removes their notes and tasks too.`)) return;
          await sb.from("contacts").delete().eq("id", id);
          invalidate("contacts");
          invalidate("today");
          router.replace("/contacts");
        }}
      >
        Delete contact
      </Button>

      <LogSheet
        open={!!logOpen}
        initialType={logOpen ?? "note"}
        onClose={() => setLogOpen(null)}
        onSave={async (type, summary, date) => {
          const { error } = await sb.from("interactions").insert({ contact_id: id, type, summary, occurred_at: date });
          if (error) return toast(error.message);
          setLogOpen(null);
          invalidate("contacts");
          invalidate("today");
          void reload();
          toast("Logged");
        }}
      />
      <TaskSheet
        kind={taskOpen}
        onClose={() => setTaskOpen(null)}
        onSave={async (title, due) => {
          const { error } = await sb.from("tasks").insert({ contact_id: id, title, kind: taskOpen, due_on: due || null });
          if (error) return toast(error.message);
          setTaskOpen(null);
          invalidate("tasks");
          invalidate("today");
          void reload();
        }}
      />
    </Page>
  );
}

function LogSheet({ open, initialType, onClose, onSave }: { open: boolean; initialType: InteractionType; onClose: () => void; onSave: (t: InteractionType, s: string, d: string) => void }) {
  const [type, setType] = useState<InteractionType>(initialType);
  const [summary, setSummary] = useState("");
  const [date, setDate] = useState(todayISO());
  useEffect(() => {
    if (open) {
      setType(initialType);
      setSummary("");
      setDate(todayISO());
    }
  }, [open, initialType]);
  return (
    <Sheet open={open} onClose={onClose} title="Log interaction">
      <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
        {(Object.keys(TYPE_META) as InteractionType[]).map((t) => {
          const m = TYPE_META[t];
          return (
            <button
              key={t}
              onClick={() => setType(t)}
              className={cn("press flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[15px] font-medium", type === t ? "bg-label text-bg" : "bg-elevated")}
            >
              <m.icon className="size-4" /> {m.label}
            </button>
          );
        })}
      </div>
      <Group>
        <TextArea autoFocus rows={4} placeholder={type === "note" ? "Who they are, what you discussed…" : "What happened?"} value={summary} onChange={(e) => setSummary(e.target.value)} />
        <Field label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Group>
      <Button
        className="mt-5 w-full"
        disabled={!summary.trim()}
        onClick={() => onSave(type, summary.trim(), date === todayISO() ? new Date().toISOString() : new Date(date + "T12:00:00").toISOString())}
      >
        Save
      </Button>
    </Sheet>
  );
}

function TaskSheet({ kind, onClose, onSave }: { kind: "follow_up" | "to_send" | null; onClose: () => void; onSave: (title: string, due: string) => void }) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(todayISO(3));
  const [k, setK] = useState<"follow_up" | "to_send">("follow_up");
  useEffect(() => {
    if (kind) {
      setTitle("");
      setDue(todayISO(3));
      setK(kind);
    }
  }, [kind]);
  const presets = [
    { label: "Today", v: todayISO() },
    { label: "Tomorrow", v: todayISO(1) },
    { label: "In 3 days", v: todayISO(3) },
    { label: "Next week", v: todayISO(7) },
  ];
  return (
    <Sheet open={!!kind} onClose={onClose} title={k === "to_send" ? "Something to send" : "Follow-up"}>
      <div className="mt-2">
        <Segmented value={k} onChange={setK} options={[{ value: "follow_up", label: "Follow-up" }, { value: "to_send", label: "To send" }]} />
      </div>
      <Group>
        <Field autoFocus placeholder={k === "to_send" ? "Catalogue, quote, samples…" : "Call back about pricing…"} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Field label="Due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </Group>
      <div className="mt-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button key={p.label} onClick={() => setDue(p.v)} className={cn("press rounded-full px-3 py-1.5 text-[14px] font-medium", due === p.v ? "bg-tint text-white" : "bg-elevated")}>
            {p.label}
          </button>
        ))}
      </div>
      <Button className="mt-5 w-full" disabled={!title.trim()} onClick={() => onSave(title.trim(), due)}>Add</Button>
    </Sheet>
  );
}

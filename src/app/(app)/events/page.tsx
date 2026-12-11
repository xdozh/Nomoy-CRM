"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { invalidate, must, useData } from "@/lib/use-data";
import { formatDate, todayISO } from "@/lib/utils";
import type { EventRow } from "@/lib/types";
import { Button, Empty, Field, Group, Loading, Page, Row, Sheet, toast } from "@/components/ui";

export default function EventsPage() {
  const sb = supabaseBrowser();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("new")) setOpen(true);
  }, []);
  const { data, loading } = useData("events:withcounts", async () => {
    const ev = must(await sb.from("events").select("*, contacts(count)").order("starts_on", { ascending: false, nullsFirst: false })) as (EventRow & { contacts: { count: number }[] })[];
    return ev;
  });
  const [form, setForm] = useState({ name: "", venue: "", city: "", starts_on: todayISO(), ends_on: "" });
  const [saving, setSaving] = useState(false);

  async function create() {
    if (!form.name.trim()) return;
    setSaving(true);
    const { data: ev, error } = await sb
      .from("events")
      .insert({ name: form.name.trim(), venue: form.venue || null, city: form.city || null, starts_on: form.starts_on || null, ends_on: form.ends_on || null })
      .select("id")
      .single();
    setSaving(false);
    if (error) return toast(error.message);
    localStorage.setItem("nomoy:active-event", ev.id);
    invalidate("events");
    setOpen(false);
    toast("Event created — scans will be tagged to it");
    if (new URLSearchParams(location.search).get("new")) router.push("/scan");
  }

  const today = todayISO();
  const live = data?.filter((e) => e.starts_on && e.starts_on <= today && (e.ends_on ?? e.starts_on) >= today) ?? [];
  const rest = data?.filter((e) => !live.includes(e)) ?? [];

  return (
    <Page title="Events" subtitle="Exhibitions, conferences, meetups" action={<button onClick={() => setOpen(true)} className="text-tint" aria-label="New event"><Plus className="size-6" /></button>}>
      {loading ? (
        <Loading />
      ) : data?.length ? (
        <>
          {live.length > 0 && (
            <Group title={<span className="text-green">Happening now</span>}>
              {live.map((e) => (
                <Row key={e.id} href={`/events/${e.id}`} icon={<CalendarDays className="size-6 text-green" />} title={e.name} subtitle={[e.venue, e.city].filter(Boolean).join(", ")} detail={`${e.contacts[0]?.count ?? 0} people`} />
              ))}
            </Group>
          )}
          <Group title="All events">
            {rest.map((e) => (
              <Row
                key={e.id}
                href={`/events/${e.id}`}
                icon={<CalendarDays className="size-6 text-tint" />}
                title={e.name}
                subtitle={[formatDate(e.starts_on), e.city].filter(Boolean).join(" · ")}
                detail={`${e.contacts[0]?.count ?? 0}`}
              />
            ))}
          </Group>
        </>
      ) : (
        <Empty icon={<CalendarDays className="size-12" />} title="No events yet" body="Create one before an exhibition and every card you scan gets tagged to it." action={<Button onClick={() => setOpen(true)}>New event</Button>} />
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="New event">
        <Group>
          <Field autoFocus placeholder="e.g. Gitex Global 2026" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Field label="Venue" placeholder="Venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
          <Field label="City" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <Field label="Starts" type="date" value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} />
          <Field label="Ends" type="date" value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} />
        </Group>
        <Button className="mt-5 w-full" loading={saving} disabled={!form.name.trim()} onClick={create}>Create & use for scanning</Button>
      </Sheet>
    </Page>
  );
}

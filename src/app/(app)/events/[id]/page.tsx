"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, MapPin } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { invalidate, must, useData } from "@/lib/use-data";
import { formatDate } from "@/lib/utils";
import type { Contact, EventRow } from "@/lib/types";
import { ContactRow } from "@/components/rows";
import { Button, Empty, Group, Loading, Page, toast } from "@/components/ui";

export default function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sb = supabaseBrowser();
  const router = useRouter();
  const [active, setActive] = useState(false);
  useEffect(() => setActive(localStorage.getItem("nomoy:active-event") === id), [id]);
  const { data, loading } = useData(`event:${id}`, async () => {
    const [e, c] = await Promise.all([
      sb.from("events").select("*").eq("id", id).single(),
      sb.from("contacts").select("*").eq("event_id", id).order("met_at", { ascending: false }),
    ]);
    return { event: must(e) as EventRow, contacts: must(c) as Contact[] };
  });
  if (loading || !data) return <Page title="" back="/events"><Loading /></Page>;
  const e = data.event;
  const followed = data.contacts.filter((c) => c.last_contacted_at && c.met_at && c.last_contacted_at > c.met_at).length;
  return (
    <Page
      title={e.name}
      back="/events"
      subtitle={
        <span className="flex items-center gap-1">
          {[formatDate(e.starts_on), e.ends_on && e.ends_on !== e.starts_on ? formatDate(e.ends_on) : null].filter(Boolean).join(" – ")}
          {(e.venue || e.city) && <><MapPin className="ml-1 size-3.5" />{[e.venue, e.city].filter(Boolean).join(", ")}</>}
        </span>
      }
    >
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-[14px] bg-elevated p-4">
          <div className="text-[28px] font-bold">{data.contacts.length}</div>
          <div className="text-[13px] text-label-2">People met</div>
        </div>
        <div className="rounded-[14px] bg-elevated p-4">
          <div className="text-[28px] font-bold">{followed}</div>
          <div className="text-[13px] text-label-2">Followed up since</div>
        </div>
      </div>
      <Button
        className="mt-4 w-full"
        variant={active ? "secondary" : "primary"}
        onClick={() => {
          localStorage.setItem("nomoy:active-event", id);
          setActive(true);
          router.push("/scan");
        }}
      >
        <Camera className="size-5" /> {active ? "Scanning for this event" : "Scan cards for this event"}
      </Button>
      {data.contacts.length ? (
        <Group title="People">
          {data.contacts.map((c) => <ContactRow key={c.id} c={c} />)}
        </Group>
      ) : (
        <Empty title="No one yet" body="Cards scanned while this event is active show up here." />
      )}
      <Button
        variant="destructive"
        className="mt-8 w-full"
        onClick={async () => {
          if (!confirm("Delete this event? Contacts stay, they just lose the event tag.")) return;
          const { error } = await sb.from("events").delete().eq("id", id);
          if (error) return toast(error.message);
          if (localStorage.getItem("nomoy:active-event") === id) localStorage.removeItem("nomoy:active-event");
          invalidate("events");
          router.replace("/events");
        }}
      >
        Delete event
      </Button>
    </Page>
  );
}

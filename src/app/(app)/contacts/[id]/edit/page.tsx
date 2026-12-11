"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { invalidate, must, useData } from "@/lib/use-data";
import type { Contact, EventRow } from "@/lib/types";
import { cleanDraft, ContactForm, emptyDraft, type ContactDraft } from "@/components/contact-form";
import { Button, Loading, Page, toast } from "@/components/ui";

export default function EditContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const sb = supabaseBrowser();
  const [draft, setDraft] = useState<ContactDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const { data: events } = useData("events:list", async () =>
    must(await sb.from("events").select("*").order("starts_on", { ascending: false, nullsFirst: false })) as EventRow[],
  );
  useEffect(() => {
    void sb.from("contacts").select("*").eq("id", id).single().then(({ data }: { data: unknown }) => {
      const c = data as Contact;
      const base = emptyDraft();
      setDraft({
        ...base,
        ...Object.fromEntries(Object.keys(base).map((k) => [k, (c as unknown as Record<string, unknown>)[k] ?? (base as unknown as Record<string, unknown>)[k]])),
        emails: c.emails.length ? c.emails : [""],
        phones: c.phones.length ? c.phones : [""],
      } as ContactDraft);
    });
  }, [id, sb]);

  async function save() {
    if (!draft) return;
    setSaving(true);
    const clean = cleanDraft(draft);
    let geo = {};
    const q = [clean.address, clean.city, clean.country].filter(Boolean).join(", ");
    if (q) {
      const g = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => null);
      if (g) geo = { lat: g.lat, lng: g.lng };
    }
    const { error } = await sb.from("contacts").update({ ...clean, ...geo, needs_review: false }).eq("id", id);
    setSaving(false);
    if (error) return toast(error.message);
    invalidate("contact");
    invalidate("contacts");
    invalidate("today");
    router.replace(`/contacts/${id}`);
  }

  return (
    <Page title="Edit contact" back={`/contacts/${id}`} action={<button onClick={save} disabled={saving} className="text-[17px] font-semibold text-tint">Done</button>}>
      {draft ? (
        <>
          <ContactForm value={draft} onChange={setDraft} events={events} showNextStep={false} />
          <Button className="mt-6 w-full" loading={saving} onClick={save}>Save</Button>
        </>
      ) : (
        <Loading />
      )}
    </Page>
  );
}

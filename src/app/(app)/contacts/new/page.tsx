"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { createContact } from "@/lib/contacts";
import { must, useData } from "@/lib/use-data";
import type { EventRow } from "@/lib/types";
import { ContactForm, emptyDraft } from "@/components/contact-form";
import { Button, Group, Page, TextArea, toast } from "@/components/ui";

export default function NewContactPage() {
  const router = useRouter();
  const sb = supabaseBrowser();
  const [draft, setDraft] = useState(emptyDraft());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const { data: events } = useData("events:list", async () =>
    must(await sb.from("events").select("*").order("starts_on", { ascending: false, nullsFirst: false })) as EventRow[],
  );
  async function save() {
    if (!draft.first_name && !draft.last_name && !draft.company) return toast("Add a name or company");
    setSaving(true);
    try {
      const id = await createContact(draft, { source: "manual" }, { note });
      router.replace(`/contacts/${id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed");
      setSaving(false);
    }
  }
  return (
    <Page title="New contact" back="/contacts" action={<button onClick={save} disabled={saving} className="text-[17px] font-semibold text-tint">Done</button>}>
      <ContactForm value={draft} onChange={setDraft} events={events} />
      <Group title="Notes">
        <TextArea placeholder="What did you talk about?" value={note} onChange={(e) => setNote(e.target.value)} />
      </Group>
      <Button className="mt-6 w-full" loading={saving} onClick={save}>Save contact</Button>
    </Page>
  );
}

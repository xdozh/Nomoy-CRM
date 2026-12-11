"use client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cleanDraft, type ContactDraft } from "@/components/contact-form";
import { invalidate } from "@/lib/use-data";

export async function createContact(
  draft: ContactDraft,
  extra: Record<string, unknown> = {},
  opts: { note?: string; metSummary?: string; metAt?: string } = {},
) {
  const sb = supabaseBrowser();
  const row = { ...cleanDraft(draft), ...extra };
  const { data, error } = await sb.from("contacts").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  const id = data.id as string;
  const followups: PromiseLike<unknown>[] = [];
  if (opts.metSummary) {
    followups.push(
      sb.from("interactions").insert({ contact_id: id, type: "met", summary: opts.metSummary, occurred_at: opts.metAt ?? new Date().toISOString() }),
    );
  }
  if (opts.note?.trim()) {
    followups.push(sb.from("interactions").insert({ contact_id: id, type: "note", summary: opts.note.trim() }));
  }
  if (row.next_step) {
    followups.push(sb.from("tasks").insert({ contact_id: id, title: row.next_step, due_on: row.next_step_due }));
  }
  await Promise.all(followups);
  invalidate("contacts");
  invalidate("today");
  invalidate("tasks");
  invalidate("event");
  return id;
}

export async function signedCardUrl(path: string | null) {
  if (!path) return null;
  const { data } = await supabaseBrowser().storage.from("cards").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

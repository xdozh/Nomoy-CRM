"use client";
import { Plus, X } from "lucide-react";
import type { Contact, EventRow } from "@/lib/types";
import { Field, Group, TextArea } from "./ui";

export type ContactDraft = Pick<
  Contact,
  "first_name" | "last_name" | "title" | "company" | "emails" | "phones" | "website" | "linkedin" | "address" | "city" | "country" | "about" | "tags" | "event_id" | "next_step" | "next_step_due"
>;

export const emptyDraft = (): ContactDraft => ({
  first_name: "",
  last_name: "",
  title: "",
  company: "",
  emails: [""],
  phones: [""],
  website: "",
  linkedin: "",
  address: "",
  city: "",
  country: "",
  about: "",
  tags: [],
  event_id: null,
  next_step: "",
  next_step_due: null,
});

/** Strip blanks and convert "" → null for the database. */
export function cleanDraft(d: ContactDraft) {
  const s = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
  return {
    first_name: s(d.first_name),
    last_name: s(d.last_name),
    title: s(d.title),
    company: s(d.company),
    emails: d.emails.map((e) => e.trim().toLowerCase()).filter(Boolean),
    phones: d.phones.map((p) => p.trim()).filter(Boolean),
    website: s(d.website),
    linkedin: s(d.linkedin),
    address: s(d.address),
    city: s(d.city),
    country: s(d.country),
    about: s(d.about),
    tags: d.tags.map((t) => t.trim()).filter(Boolean),
    event_id: d.event_id || null,
    next_step: s(d.next_step),
    next_step_due: d.next_step_due || null,
  };
}

function ListField({
  label,
  values,
  onChange,
  type,
  placeholder,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  type: string;
  placeholder: string;
}) {
  const list = values.length ? values : [""];
  return (
    <>
      {list.map((v, i) => (
        <div key={i} className="flex items-center border-b border-separator pl-4 last:border-b-0">
          <span className="w-24 shrink-0 text-[15px] text-label-2">{i === 0 ? label : ""}</span>
          <input
            type={type}
            value={v}
            placeholder={placeholder}
            inputMode={type === "tel" ? "tel" : type === "email" ? "email" : undefined}
            onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[17px] outline-none placeholder:text-label-3"
          />
          {list.length > 1 && (
            <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} className="px-3 text-label-3">
              <X className="size-4" />
            </button>
          )}
          {i === list.length - 1 && (
            <button type="button" onClick={() => onChange([...list, ""])} className="px-3 text-tint" aria-label={`Add ${label}`}>
              <Plus className="size-5" />
            </button>
          )}
        </div>
      ))}
    </>
  );
}

export function ContactForm({
  value,
  onChange,
  events,
  showNextStep = true,
}: {
  value: ContactDraft;
  onChange: (v: ContactDraft) => void;
  events?: EventRow[];
  showNextStep?: boolean;
}) {
  const set = <K extends keyof ContactDraft>(k: K, v: ContactDraft[K]) => onChange({ ...value, [k]: v });
  return (
    <>
      <Group>
        <Field label="First" placeholder="First name" value={value.first_name ?? ""} onChange={(e) => set("first_name", e.target.value)} autoCapitalize="words" />
        <Field label="Last" placeholder="Last name" value={value.last_name ?? ""} onChange={(e) => set("last_name", e.target.value)} autoCapitalize="words" />
        <Field label="Title" placeholder="Job title" value={value.title ?? ""} onChange={(e) => set("title", e.target.value)} />
        <Field label="Company" placeholder="Company" value={value.company ?? ""} onChange={(e) => set("company", e.target.value)} />
      </Group>
      <Group>
        <ListField label="Phone" type="tel" placeholder="+971 …" values={value.phones} onChange={(v) => set("phones", v)} />
      </Group>
      <Group>
        <ListField label="Email" type="email" placeholder="name@company.com" values={value.emails} onChange={(v) => set("emails", v)} />
      </Group>
      <Group>
        <Field label="Website" placeholder="company.com" value={value.website ?? ""} onChange={(e) => set("website", e.target.value)} inputMode="url" autoCapitalize="off" />
        <Field label="LinkedIn" placeholder="linkedin.com/in/…" value={value.linkedin ?? ""} onChange={(e) => set("linkedin", e.target.value)} inputMode="url" autoCapitalize="off" />
      </Group>
      <Group>
        <Field label="Address" placeholder="Street, building" value={value.address ?? ""} onChange={(e) => set("address", e.target.value)} />
        <Field label="City" placeholder="City" value={value.city ?? ""} onChange={(e) => set("city", e.target.value)} />
        <Field label="Country" placeholder="Country" value={value.country ?? ""} onChange={(e) => set("country", e.target.value)} />
      </Group>
      <Group>
        <TextArea label="Who they are" placeholder="What they do, how you know them…" value={value.about ?? ""} onChange={(e) => set("about", e.target.value)} />
        <Field
          label="Tags"
          placeholder="supplier, hot lead"
          value={value.tags.join(", ")}
          onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trimStart()))}
          autoCapitalize="off"
        />
        {events && (
          <label className="flex min-h-11 items-center gap-3 pl-4">
            <span className="w-24 shrink-0 text-[15px] text-label-2">Met at</span>
            <select
              value={value.event_id ?? ""}
              onChange={(e) => set("event_id", e.target.value || null)}
              className="min-w-0 flex-1 appearance-none bg-transparent py-2.5 pr-4 text-[17px] outline-none"
            >
              <option value="">No event</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </Group>
      {showNextStep && (
        <Group title="Next step">
          <Field label="What" placeholder="Send catalogue, call back…" value={value.next_step ?? ""} onChange={(e) => set("next_step", e.target.value)} />
          <Field label="By" type="date" value={value.next_step_due ?? ""} onChange={(e) => set("next_step_due", e.target.value || null)} />
        </Group>
      )}
    </>
  );
}

"use client";
import Link from "next/link";
import { Check, Package, Repeat } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { invalidate } from "@/lib/use-data";
import { cn, formatDate, fullName, relativeDays, staleness, todayISO } from "@/lib/utils";
import type { Contact, Task } from "@/lib/types";
import { Avatar, toast } from "./ui";

export type TaskWithContact = Task & { contact?: Pick<Contact, "id" | "first_name" | "last_name" | "company"> | null };

export function TaskRow({ task, showContact = true }: { task: TaskWithContact; showContact?: boolean }) {
  const done = !!task.done_at;
  const overdue = !done && task.due_on && task.due_on < todayISO();
  const today = !done && task.due_on === todayISO();
  async function toggle() {
    const sb = supabaseBrowser();
    const { error } = await sb.from("tasks").update({ done_at: done ? null : new Date().toISOString() }).eq("id", task.id);
    if (error) return toast(error.message);
    if (!done && navigator.vibrate) navigator.vibrate(10);
    toast(done ? "Marked not done" : "Done ✓");
    invalidate("tasks");
    invalidate("today");
    invalidate(`contact:${task.contact_id}`);
  }
  return (
    <div className="group flex items-center gap-3 pl-4">
      <button
        onClick={toggle}
        aria-label={done ? "Mark not done" : "Mark done"}
        className={cn(
          "press flex size-[22px] shrink-0 items-center justify-center rounded-full border-2",
          done ? "border-tint bg-tint" : "border-label-3",
        )}
      >
        {done && <Check className="size-3.5 text-white" strokeWidth={3.5} />}
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
        <div className="min-w-0 flex-1">
          <div className={cn("flex items-center gap-1.5 text-[17px]", done && "text-label-3 line-through")}>
            {task.kind === "to_send" && <Package className="size-4 shrink-0 text-orange" />}
            <span className="truncate">{task.title}</span>
          </div>
          <div className="truncate text-[14px] text-label-2">
            {showContact && task.contact && (
              <Link href={`/contacts/${task.contact.id}`} className="text-tint">
                {fullName(task.contact)}
              </Link>
            )}
            {showContact && task.contact && task.due_on && " · "}
            {task.due_on && (
              <span className={cn(overdue && "font-medium text-red", today && "font-medium text-orange")}>
                {overdue ? "Overdue · " : today ? "Today · " : ""}
                {formatDate(task.due_on, { day: "numeric", month: "short" })}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactRow({ c, detail }: { c: Contact; detail?: React.ReactNode }) {
  const name = fullName(c);
  const st = staleness(c.last_contacted_at);
  return (
    <Link href={`/contacts/${c.id}`} className="group block active:bg-fill">
      <div className="flex items-center gap-3 pl-4">
        <Avatar name={name} />
        <div className="flex min-w-0 flex-1 items-center gap-2 border-b border-separator py-2.5 pr-4 group-last:border-b-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 truncate text-[17px] font-medium">
              {name}
              {c.needs_review && <span className="size-2 shrink-0 rounded-full bg-tint" title="Needs review" />}
            </div>
            <div className="truncate text-[14px] text-label-2">
              {[c.title, c.company && c.company !== name ? c.company : null].filter(Boolean).join(" · ") || c.emails[0] || "—"}
            </div>
          </div>
          {detail ?? (
            <div className="flex shrink-0 items-center gap-1.5 text-[13px] text-label-2">
              <span
                className={cn(
                  "size-2 rounded-full",
                  st === "fresh" && "bg-green",
                  st === "warm" && "bg-orange",
                  st === "cold" && "bg-red",
                  st === "never" && "bg-label-3",
                )}
              />
              {relativeDays(c.last_contacted_at)}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ReconnectIcon() {
  return <Repeat className="size-4" />;
}

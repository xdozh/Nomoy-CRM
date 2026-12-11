"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, CheckCircle2, Inbox, ScanLine } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { todayISO } from "@/lib/utils";
import type { Contact } from "@/lib/types";
import { useProfile } from "@/components/app-shell";
import { ContactRow, TaskRow, type TaskWithContact } from "@/components/rows";
import { Badge, Empty, Group, Loading, Page } from "@/components/ui";
import { useScanQueue } from "@/components/offline-queue";

const TASK_SELECT = "*, contact:contacts(id, first_name, last_name, company)";

export default function TodayPage() {
  const me = useProfile();
  const sb = supabaseBrowser();
  const queue = useScanQueue();
  const { data, loading } = useData("today", async () => {
    const soon = todayISO(7);
    const cold = new Date(Date.now() - 45 * 86_400_000).toISOString();
    const [tasks, review, reconnect, recent] = await Promise.all([
      sb.from("tasks").select(TASK_SELECT).is("done_at", null).or(`due_on.lte.${soon},due_on.is.null`).order("due_on", { ascending: true, nullsFirst: false }).limit(50),
      sb.from("contacts").select("*").eq("needs_review", true).order("created_at", { ascending: false }).limit(20),
      sb.from("contacts").select("*").lt("last_contacted_at", cold).order("last_contacted_at", { ascending: true }).limit(8),
      sb.from("contacts").select("*").order("created_at", { ascending: false }).limit(5),
    ]);
    return {
      tasks: must(tasks) as TaskWithContact[],
      review: must(review) as Contact[],
      reconnect: must(reconnect) as Contact[],
      recent: must(recent) as Contact[],
    };
  });

  const [subtitle, setSubtitle] = useState("");
  const first = me.full_name?.split(" ")[0] ?? "";
  useEffect(() => {
    const hour = new Date().getHours();
    const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    setSubtitle(`${greet}${first ? `, ${first}` : ""} · ${new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`);
  }, [first]);
  const today = todayISO();
  const overdue = data?.tasks.filter((t) => t.due_on && t.due_on < today) ?? [];
  const dueToday = data?.tasks.filter((t) => t.due_on === today) ?? [];
  const upcoming = data?.tasks.filter((t) => !t.due_on || t.due_on > today) ?? [];

  return (
    <Page
      title="Today"
      subtitle={subtitle || "\u00a0"}
    >
      <Link
        href="/scan"
        className="press mt-3 flex items-center gap-4 rounded-[16px] bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6] p-4 text-white shadow-lg shadow-tint/20"
      >
        <div className="flex size-12 items-center justify-center rounded-full bg-white/20">
          <Camera className="size-6" />
        </div>
        <div className="flex-1">
          <div className="text-[17px] font-semibold">Scan a business card</div>
          <div className="text-[14px] text-white/80">Snap it — Nomoy fills in the rest</div>
        </div>
      </Link>

      {queue.length > 0 && (
        <Group>
          <div className="flex items-center gap-3 px-4 py-3 text-[15px]">
            <ScanLine className="size-5 text-tint" />
            <span className="flex-1">
              {queue.length} card{queue.length > 1 ? "s" : ""} waiting to upload
            </span>
            <Badge tone="blue">{navigator.onLine ? "Syncing" : "Offline"}</Badge>
          </div>
        </Group>
      )}

      {loading ? (
        <Loading />
      ) : (
        <>
          {overdue.length > 0 && (
            <Group title={<span className="text-red">Overdue · {overdue.length}</span>}>
              {overdue.map((t) => <TaskRow key={t.id} task={t} />)}
            </Group>
          )}
          <Group title={`Due today · ${dueToday.length}`}>
            {dueToday.length ? (
              dueToday.map((t) => <TaskRow key={t.id} task={t} />)
            ) : (
              <div className="flex items-center gap-2 px-4 py-3 text-[15px] text-label-2">
                <CheckCircle2 className="size-5 text-green" /> Nothing due today
              </div>
            )}
          </Group>
          {upcoming.length > 0 && (
            <Group title="Next 7 days">
              {upcoming.map((t) => <TaskRow key={t.id} task={t} />)}
            </Group>
          )}
          {data!.review.length > 0 && (
            <Group title={`Check scanned cards · ${data!.review.length}`} footer="Scanned offline or in batch — tap to confirm the details.">
              {data!.review.map((c) => <ContactRow key={c.id} c={c} />)}
            </Group>
          )}
          {data!.reconnect.length > 0 && (
            <Group title="Time to reconnect" footer="No contact in 45+ days.">
              {data!.reconnect.map((c) => <ContactRow key={c.id} c={c} />)}
            </Group>
          )}
          {data!.recent.length > 0 ? (
            <Group title="Recently added">
              {data!.recent.map((c) => <ContactRow key={c.id} c={c} />)}
            </Group>
          ) : (
            <Empty icon={<Inbox className="size-12" />} title="No contacts yet" body="Scan your first business card or add someone manually." />
          )}
        </>
      )}
    </Page>
  );
}

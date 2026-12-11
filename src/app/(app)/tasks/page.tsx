"use client";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { TaskRow, type TaskWithContact } from "@/components/rows";
import { Empty, Group, Loading, Page, Segmented } from "@/components/ui";

export default function TasksPage() {
  const sb = supabaseBrowser();
  const [view, setView] = useState<"mine" | "all" | "done">("mine");
  const { data, loading } = useData(`tasks:${view}`, async () => {
    const { data: { user } } = await sb.auth.getUser();
    let q = sb.from("tasks").select("*, contact:contacts(id, first_name, last_name, company)");
    if (view === "done") q = q.not("done_at", "is", null).order("done_at", { ascending: false }).limit(100);
    else {
      q = q.is("done_at", null).order("due_on", { ascending: true, nullsFirst: false });
      if (view === "mine") q = q.eq("assignee_id", user!.id);
    }
    return must(await q) as TaskWithContact[];
  });
  const sendItems = data?.filter((t) => t.kind === "to_send" && !t.done_at) ?? [];
  const others = data?.filter((t) => !(t.kind === "to_send" && !t.done_at)) ?? [];
  return (
    <Page title="Follow-ups" back="/me">
      <div className="mt-2">
        <Segmented value={view} onChange={setView} options={[{ value: "mine", label: "Mine" }, { value: "all", label: "Team" }, { value: "done", label: "Done" }]} />
      </div>
      {loading ? <Loading /> : !data?.length ? (
        <Empty icon={<CheckCircle2 className="size-12" />} title="All clear" body="Nothing to follow up on." />
      ) : (
        <>
          {sendItems.length > 0 && <Group title="To send">{sendItems.map((t) => <TaskRow key={t.id} task={t} />)}</Group>}
          {others.length > 0 && <Group title={view === "done" ? "Completed" : "Follow-ups"}>{others.map((t) => <TaskRow key={t.id} task={t} />)}</Group>}
        </>
      )}
    </Page>
  );
}

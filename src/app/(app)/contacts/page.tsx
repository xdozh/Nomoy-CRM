"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, Plus, Search, Users } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { daysSince, fullName } from "@/lib/utils";
import type { Contact } from "@/lib/types";
import { ContactRow } from "@/components/rows";
import { Chip, Empty, Group, Loading, Page } from "@/components/ui";

type Filter = "all" | "review" | "cold" | "mine";
type Sort = "recent" | "az" | "last";

export default function ContactsPage() {
  const sb = supabaseBrowser();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [tag, setTag] = useState<string | null>(null);
  const { data, loading } = useData("contacts:all", async () => {
    const { data: { user } } = await sb.auth.getUser();
    const rows = must(await sb.from("contacts").select("*").order("created_at", { ascending: false }).limit(5000)) as Contact[];
    return { rows, me: user?.id };
  });

  const tags = useMemo(() => {
    const m = new Map<string, number>();
    data?.rows.forEach((c) => c.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  }, [data]);

  const list = useMemo(() => {
    if (!data) return [];
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    let rows = data.rows.filter((c) => {
      if (filter === "review" && !c.needs_review) return false;
      if (filter === "cold" && (daysSince(c.last_contacted_at) ?? 9999) < 45) return false;
      if (filter === "mine" && c.owner_id !== data.me) return false;
      if (tag && !c.tags.includes(tag)) return false;
      if (!terms.length) return true;
      const hay = [c.first_name, c.last_name, c.company, c.title, c.city, c.country, c.about, ...c.emails, ...c.phones, ...c.tags]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
    if (sort === "az") rows = [...rows].sort((a, b) => fullName(a).localeCompare(fullName(b)));
    if (sort === "last")
      rows = [...rows].sort((a, b) => (b.last_contacted_at ?? "").localeCompare(a.last_contacted_at ?? ""));
    return rows;
  }, [data, q, filter, sort, tag]);

  return (
    <Page
      title="Contacts"
      subtitle={data ? `${data.rows.length} people` : undefined}
      action={
        <>
          <a href="/api/export" className="text-tint" aria-label="Export CSV" title="Export CSV">
            <Download className="size-[22px]" />
          </a>
          <Link href="/contacts/new" className="text-tint" aria-label="New contact">
            <Plus className="size-6" />
          </Link>
        </>
      }
    >
      <div className="sticky top-[calc(env(safe-area-inset-top)+44px)] z-20 -mx-4 bg-bg/90 px-4 pb-2 pt-1 blur-bar">
        <div className="flex h-10 items-center gap-2 rounded-[10px] bg-fill px-3">
          <Search className="size-4 text-label-2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, company, city, notes…"
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-label-2"
            type="search"
          />
        </div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          <Chip active={filter === "all" && !tag} onClick={() => { setFilter("all"); setTag(null); }}>All</Chip>
          <Chip active={filter === "mine"} onClick={() => setFilter(filter === "mine" ? "all" : "mine")}>Mine</Chip>
          <Chip active={filter === "review"} onClick={() => setFilter(filter === "review" ? "all" : "review")}>To check</Chip>
          <Chip active={filter === "cold"} onClick={() => setFilter(filter === "cold" ? "all" : "cold")}>Gone cold</Chip>
          {tags.map((t) => (
            <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? null : t)}>#{t}</Chip>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[13px] text-label-2">
        Sort:
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-transparent text-[13px] font-medium text-tint outline-none">
          <option value="recent">Recently added</option>
          <option value="az">Name A–Z</option>
          <option value="last">Last contacted</option>
        </select>
      </div>

      {loading ? (
        <Loading />
      ) : list.length ? (
        <Group className="mt-2">
          {list.slice(0, 500).map((c) => (
            <ContactRow key={c.id} c={c} />
          ))}
        </Group>
      ) : (
        <Empty
          icon={<Users className="size-12" />}
          title={q || filter !== "all" || tag ? "No matches" : "No contacts yet"}
          body={q ? "Try a different search." : "Scan a card or add a contact."}
        />
      )}
    </Page>
  );
}

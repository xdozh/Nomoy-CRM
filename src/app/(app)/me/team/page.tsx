"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { invalidate, must, useData } from "@/lib/use-data";
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/lib/types";
import { useProfile } from "@/components/app-shell";
import { Avatar, Badge, Button, Field, Group, Loading, Page, Row, Segmented, toast } from "@/components/ui";

type Invite = { email: string; role: string; created_at: string; accepted_at: string | null };

export default function TeamPage() {
  const me = useProfile();
  const sb = supabaseBrowser();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [busy, setBusy] = useState(false);
  const [appUrl, setAppUrl] = useState("the app");
  useEffect(() => setAppUrl(location.origin), []);
  const { data, loading, reload } = useData("team", async () => {
    const [p, i] = await Promise.all([
      sb.from("profiles").select("*").order("created_at"),
      sb.from("invites").select("*").order("created_at", { ascending: false }),
    ]);
    return { people: must(p) as Profile[], invites: must(i) as Invite[] };
  });
  if (me.role !== "admin") return <Page title="Team" back="/me"><p className="mt-4 text-label-2">Only admins can manage the team.</p></Page>;

  async function invite() {
    const e = email.trim().toLowerCase();
    if (!e.includes("@")) return toast("Enter an email");
    setBusy(true);
    const { error } = await sb.from("invites").upsert({ email: e, role, invited_by: me.id });
    setBusy(false);
    if (error) return toast(error.message);
    setEmail("");
    toast("Invited — they can now sign in with this email");
    void reload();
  }

  async function setPersonRole(p: Profile, r: Profile["role"]) {
    if (p.id === me.id) return toast("You can't change your own role");
    const { error } = await sb.from("profiles").update({ role: r }).eq("id", p.id);
    if (error) return toast(error.message);
    invalidate("team");
    void reload();
  }


  const pending = data?.invites.filter((i) => !i.accepted_at) ?? [];

  return (
    <Page title="Team" back="/me">
      <Group title="Invite someone" footer={`They sign in at ${appUrl} with this email and get a code. Admins can invite and remove people.`}>
        <Field placeholder="colleague@company.com" type="email" inputMode="email" autoCapitalize="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="px-4 py-2.5">
          <Segmented value={role} onChange={setRole} options={[{ value: "member", label: "Member" }, { value: "admin", label: "Admin" }]} />
        </div>
      </Group>
      <Button className="mt-3 w-full" loading={busy} onClick={invite}>Send invite</Button>

      {loading ? <Loading /> : (
        <>
          <Group title={`Members · ${data!.people.filter((p) => p.role === "admin" || p.role === "member").length}`}>
            {data!.people.map((p) => (
              <Row
                key={p.id}
                icon={<Avatar name={p.full_name ?? p.email} size={36} />}
                title={<span className={p.role === "disabled" ? "text-label-3 line-through" : ""}>{p.full_name ?? p.email}</span>}
                subtitle={p.email}
                detail={
                  p.id === me.id ? <Badge tone="blue">You · Admin</Badge> : (
                    <select
                      value={p.role}
                      onChange={(e) => {
                        const r = e.target.value as Profile["role"];
                        if (r === "disabled" && !confirm(`Remove ${p.full_name ?? p.email}'s access?`)) return;
                        void setPersonRole(p, r);
                      }}
                      className="bg-transparent text-[15px] text-tint outline-none"
                    >
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                      <option value="pending">Pending</option>
                      <option value="disabled">Removed</option>
                    </select>
                  )
                }
              />
            ))}
          </Group>
          {pending.length > 0 && (
            <Group title="Invited, not signed in yet">
              {pending.map((i) => (
                <Row
                  key={i.email}
                  title={i.email}
                  subtitle={`${i.role} · invited ${formatDate(i.created_at)}`}
                  detail={
                    <button
                      className="text-red"
                      onClick={async () => {
                        await sb.from("invites").delete().eq("email", i.email);
                        void reload();
                      }}
                    >
                      Cancel
                    </button>
                  }
                />
              ))}
            </Group>
          )}
        </>
      )}
    </Page>
  );
}

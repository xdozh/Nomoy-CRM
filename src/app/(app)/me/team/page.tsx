"use client";
import { useState } from "react";
import { KeyRound, RefreshCw } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import type { Profile } from "@/lib/types";
import { useProfile } from "@/components/app-shell";
import { Avatar, Badge, Button, Field, Group, Loading, Page, Row, Segmented, Sheet, toast } from "@/components/ui";

function genPassword() {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(r, (n) => a[n % a.length]).join("");
}

async function api(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Failed");
  return j;
}

export default function TeamPage() {
  const me = useProfile();
  const sb = supabaseBrowser();
  const [form, setForm] = useState({ full_name: "", email: "", password: genPassword(), role: "admin" as "admin" | "member" });
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [resetFor, setResetFor] = useState<Profile | null>(null);
  const [newPw, setNewPw] = useState("");
  const { data, loading, reload } = useData("team", async () => must(await sb.from("profiles").select("*").order("created_at")) as Profile[]);
  if (me.role !== "admin") return <Page title="Team" back="/me"><p className="mt-4 text-label-2">Only admins can manage the team.</p></Page>;

  async function add() {
    setBusy(true);
    try {
      await api("/api/team/users", "POST", form);
      setCreated({ email: form.email.trim().toLowerCase(), password: form.password });
      setForm({ full_name: "", email: "", password: genPassword(), role: "admin" });
      void reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function setRole(p: Profile, role: "admin" | "member") {
    const { error } = await sb.from("profiles").update({ role }).eq("id", p.id);
    if (error) return toast(error.message);
    void reload();
  }

  async function access(p: Profile, action: "remove" | "restore") {
    if (action === "remove" && !confirm(`Remove ${p.full_name ?? p.email}'s access? Their contacts and notes stay.`)) return;
    try {
      await api(`/api/team/users/${p.id}`, "PATCH", { action });
      void reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <Page title="Team" back="/me">
      <Group title="Add a person" footer="They sign in with this email and password. Share the password with them privately; they can change it under Me → Change password.">
        <Field label="Name" placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <Field label="Email" placeholder="name@nomoy.co" type="email" inputMode="email" autoCapitalize="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div className="flex items-center border-b border-separator pl-4">
          <span className="w-24 shrink-0 text-[15px] text-label-2">Password</span>
          <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="min-w-0 flex-1 bg-transparent py-2.5 font-mono text-[16px] outline-none" />
          <button onClick={() => setForm({ ...form, password: genPassword() })} className="px-4 text-tint" aria-label="New password"><RefreshCw className="size-4" /></button>
        </div>
        <div className="px-4 py-2.5">
          <Segmented value={form.role} onChange={(role) => setForm({ ...form, role })} options={[{ value: "admin", label: "Admin" }, { value: "member", label: "Member" }]} />
        </div>
      </Group>
      <Button className="mt-3 w-full" loading={busy} disabled={!form.email.includes("@") || form.password.length < 8} onClick={add}>Create account</Button>

      {loading ? <Loading /> : (
        <Group title={`People · ${data!.filter((p) => p.role !== "disabled").length}`}>
          {data!.map((p) => {
            const self = p.id === me.id;
            const removed = p.role === "disabled";
            return (
              <div key={p.id} className="border-b border-separator px-4 py-3 last:border-b-0">
                <div className="flex items-center gap-3">
                  <Avatar name={p.full_name ?? p.email} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className={removed ? "truncate text-label-3 line-through" : "truncate text-[17px]"}>{p.full_name ?? p.email}</div>
                    <div className="truncate text-[14px] text-label-2">{p.email}</div>
                  </div>
                  {self ? <Badge tone="blue">You</Badge> : removed ? <Badge tone="red">Removed</Badge> : (
                    <select value={p.role} onChange={(e) => setRole(p, e.target.value as "admin" | "member")} className="bg-transparent text-[15px] text-tint outline-none">
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  )}
                </div>
                {!self && (
                  <div className="mt-2 flex gap-4 pl-12 text-[15px]">
                    {!removed && <button className="flex items-center gap-1 text-tint" onClick={() => { setResetFor(p); setNewPw(genPassword()); }}><KeyRound className="size-4" /> Reset password</button>}
                    <button className={removed ? "text-tint" : "text-red"} onClick={() => access(p, removed ? "restore" : "remove")}>{removed ? "Restore access" : "Remove"}</button>
                  </div>
                )}
              </div>
            );
          })}
        </Group>
      )}

      <Sheet open={!!created} onClose={() => setCreated(null)} title="Account created">
        <p className="mt-2 text-[15px] text-label-2">Send these to them privately:</p>
        <Group>
          <Row title={created?.email ?? ""} subtitle="Email" />
          <Row title={<span className="font-mono">{created?.password}</span>} subtitle="Password" />
        </Group>
        <Button className="mt-4 w-full" onClick={async () => {
          await navigator.clipboard.writeText(`Nomoy CRM: ${location.origin}\nEmail: ${created?.email}\nPassword: ${created?.password}`);
          toast("Copied");
        }}>Copy login details</Button>
      </Sheet>

      <Sheet open={!!resetFor} onClose={() => setResetFor(null)} title="Reset password">
        <p className="mt-2 text-[15px] text-label-2">New password for {resetFor?.full_name ?? resetFor?.email}:</p>
        <Group>
          <div className="flex items-center pl-4">
            <input value={newPw} onChange={(e) => setNewPw(e.target.value)} className="min-w-0 flex-1 bg-transparent py-2.5 font-mono text-[17px] outline-none" />
            <button onClick={() => setNewPw(genPassword())} className="px-4 text-tint"><RefreshCw className="size-4" /></button>
          </div>
        </Group>
        <Button className="mt-4 w-full" disabled={newPw.length < 8} onClick={async () => {
          try {
            await api(`/api/team/users/${resetFor!.id}`, "PATCH", { password: newPw });
            await navigator.clipboard.writeText(newPw).catch(() => {});
            toast("Password reset & copied");
            setResetFor(null);
          } catch (e) {
            toast(e instanceof Error ? e.message : "Failed");
          }
        }}>Set password</Button>
      </Sheet>
    </Page>
  );
}

"use client";
import { useState } from "react";
import { CheckSquare, KeyRound, ContactRound, Download, LogOut, Mail, Share, Smartphone, Users } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cardUrl } from "@/lib/site";
import { useProfile } from "@/components/app-shell";
import { Avatar, Button, Field, Group, Page, Row, Sheet, toast } from "@/components/ui";

const Icon = ({ bg, children }: { bg: string; children: React.ReactNode }) => (
  <div className="flex size-[29px] items-center justify-center rounded-[7px] text-white" style={{ background: bg }}>
    {children}
  </div>
);

export default function MePage() {
  const me = useProfile();
  const [pwOpen, setPwOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const avatar = me.avatar_path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${me.avatar_path}` : null;
  return (
    <Page title="Me">
      <Group>
        <Row
          href="/me/card"
          icon={<Avatar name={me.full_name ?? me.email} src={avatar} size={58} />}
          title={<span className="text-[20px] font-semibold">{me.full_name}</span>}
          subtitle={me.slug && me.card_published ? cardUrl(me.slug).replace(/^https?:\/\//, "") : "Set up your digital card"}
        />
      </Group>

      <Group>
        <Row href="/me/card" icon={<Icon bg="#0a84ff"><ContactRound className="size-[18px]" /></Icon>} title="My digital card" subtitle="QR code, NFC, share link" />
        <Row href="/tasks" icon={<Icon bg="#ff9500"><CheckSquare className="size-[18px]" /></Icon>} title="All follow-ups" />
        <Row href="/me/email" icon={<Icon bg="#ea4335"><Mail className="size-[18px]" /></Icon>} title="Email (Gmail)" subtitle="Log emails with contacts automatically" />
        <Row onClick={() => { setPw(""); setPw2(""); setPwOpen(true); }} icon={<Icon bg="#8e8e93"><KeyRound className="size-[18px]" /></Icon>} title="Change password" chevron={false} />
        {me.role === "admin" && <Row href="/me/team" icon={<Icon bg="#5e5ce6"><Users className="size-[18px]" /></Icon>} title="Team" subtitle="Invite and manage members" />}
      </Group>

      <Group>
        <Row onClick={() => (location.href = "/api/export")} icon={<Icon bg="#34c759"><Download className="size-[18px]" /></Icon>} title="Export contacts (CSV)" chevron={false} />
        <Row
          onClick={() => alert("iPhone: open in Safari → Share → Add to Home Screen.\nAndroid: Chrome menu ⋮ → Install app / Add to Home screen.")}
          icon={<Icon bg="#8e8e93"><Smartphone className="size-[18px]" /></Icon>}
          title="Install on your phone"
          chevron={false}
          detail={<Share className="size-4" />}
        />
      </Group>

      <Group footer={`Signed in as ${me.email} · ${me.role === "admin" ? "Admin" : "Member"}`}>
        <Row
          onClick={async () => {
            await supabaseBrowser().auth.signOut();
            location.href = "/login";
          }}
          icon={<Icon bg="#ff3b30"><LogOut className="size-[18px]" /></Icon>}
          title="Sign out"
          destructive
          chevron={false}
        />
      </Group>
      <Sheet open={pwOpen} onClose={() => setPwOpen(false)} title="Change password">
        <Group>
          <Field type="password" placeholder="New password (8+ characters)" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <Field type="password" placeholder="Repeat new password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Group>
        <Button
          className="mt-4 w-full"
          disabled={pw.length < 8 || pw !== pw2}
          onClick={async () => {
            const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
            if (error) return toast(error.message);
            toast("Password changed");
            setPwOpen(false);
          }}
        >
          Save
        </Button>
      </Sheet>
    </Page>
  );
}

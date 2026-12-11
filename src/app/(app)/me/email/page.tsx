"use client";
import { useEffect, useState } from "react";
import { Mail, RefreshCw } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { relativeDays } from "@/lib/utils";
import { Button, Group, Loading, Page, Row, toast } from "@/components/ui";

type Account = { id: string; email: string; last_synced_at: string | null; last_error: string | null };

export default function EmailPage() {
  const sb = supabaseBrowser();
  const [syncing, setSyncing] = useState(false);
  const { data, loading, reload } = useData("email:accounts", async () => must(await sb.from("email_accounts").select("*")) as Account[]);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("connected")) toast("Gmail connected");
    if (p.get("error")) toast(p.get("error") === "not_configured" ? "Gmail isn't set up on the server yet" : `Couldn't connect: ${p.get("error")}`);
  }, []);
  async function sync() {
    setSyncing(true);
    const r = await fetch("/api/gmail/sync", { method: "POST" });
    const j = await r.json();
    setSyncing(false);
    toast(r.ok ? `Synced — ${j.logged} new email${j.logged === 1 ? "" : "s"} logged` : j.error);
    void reload();
  }
  return (
    <Page title="Email" back="/me">
      <p className="mt-2 text-[15px] text-label-2">
        Connect your Gmail / Google Workspace inbox. Every ~15 minutes Nomoy checks for emails to or from people in your contacts and adds them to
        that person&apos;s history, updating &ldquo;last contacted&rdquo;. Other emails are ignored and never stored.
      </p>
      {loading ? <Loading /> : (
        <>
          {data!.length > 0 && (
            <Group title="Connected">
              {data!.map((a) => (
                <Row
                  key={a.id}
                  icon={<Mail className="size-5 text-[#ea4335]" />}
                  title={a.email}
                  subtitle={a.last_error ? <span className="text-red">{a.last_error}</span> : `Last checked ${relativeDays(a.last_synced_at).toLowerCase()}`}
                  detail={
                    <button
                      className="text-red"
                      onClick={async () => {
                        if (!confirm("Disconnect this inbox? Already-logged emails stay on contacts.")) return;
                        await sb.from("email_accounts").delete().eq("id", a.id);
                        void reload();
                      }}
                    >
                      Disconnect
                    </button>
                  }
                />
              ))}
            </Group>
          )}
          <div className="mt-6 grid gap-3">
            <Button onClick={() => (location.href = "/api/gmail/connect")}>
              <Mail className="size-5" /> {data!.length ? "Connect another Gmail" : "Connect Gmail"}
            </Button>
            {data!.length > 0 && (
              <Button variant="secondary" loading={syncing} onClick={sync}>
                <RefreshCw className="size-5" /> Check now
              </Button>
            )}
          </div>
        </>
      )}
    </Page>
  );
}

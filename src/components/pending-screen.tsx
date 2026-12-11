"use client";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "./ui";

export function PendingScreen({ email }: { email: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-black px-8 text-center text-white">
      <div className="text-[12px] font-semibold uppercase tracking-[0.3em] text-white/50">Nomoy</div>
      <h1 className="mt-3 text-[28px] font-bold tracking-tight">Waiting for an invite</h1>
      <p className="mt-2 max-w-sm text-[15px] text-white/60">
        You&apos;re signed in as <span className="text-white">{email}</span>, but an admin hasn&apos;t added you to the
        team yet. Ask them to invite this email from <b>Me → Team</b>, then reload.
      </p>
      <div className="mt-8 flex gap-3">
        <Button onClick={() => location.reload()}>Reload</Button>
        <Button
          variant="secondary"
          onClick={async () => {
            await supabaseBrowser().auth.signOut();
            location.href = "/login";
          }}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}

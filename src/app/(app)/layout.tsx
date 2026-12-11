import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { PendingScreen } from "@/components/pending-screen";
import type { Profile } from "@/lib/types";

async function Gate({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getMember();
  if (!user) redirect("/login");
  if (!profile || !["admin", "member"].includes(profile.role)) {
    return <PendingScreen email={user.email ?? ""} />;
  }
  return <AppShell profile={profile as Profile}>{children}</AppShell>;
}

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-[13px] font-semibold uppercase tracking-[0.35em] text-label-3">Nomoy</div>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Splash />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

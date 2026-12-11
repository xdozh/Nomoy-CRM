"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { CalendarDays, Camera, CircleUser, Sun, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";
import { Toaster } from "./ui";
import { OfflineQueueRunner } from "./offline-queue";

const ProfileCtx = createContext<Profile | null>(null);
export const useProfile = () => useContext(ProfileCtx)!;

const TABS = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/scan", label: "Scan", icon: Camera, primary: true },
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/me", label: "Me", icon: CircleUser },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href);
}

export function AppShell({ profile, children }: { profile: Profile; children: ReactNode }) {
  const path = usePathname();
  return (
    <ProfileCtx.Provider value={profile}>
      <div className="md:flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-separator bg-elevated/60 px-3 py-5 md:flex">
          <div className="mb-6 px-3">
            <div className="text-[13px] font-semibold uppercase tracking-[0.2em] text-label-2">Nomoy</div>
            <div className="font-[family-name:var(--font-display)] text-[22px] font-bold tracking-tight">CRM</div>
          </div>
          <nav className="flex flex-col gap-0.5">
            {TABS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "flex items-center gap-3 rounded-[10px] px-3 py-2 text-[15px] font-medium",
                  isActive(path, t.href) ? "bg-tint text-white" : "text-label hover:bg-fill",
                )}
              >
                <t.icon className="size-[18px]" strokeWidth={2} />
                {t.label === "Scan" ? "Scan cards" : t.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto px-3 text-[13px] text-label-2">
            {profile.full_name}
            <div className="text-label-3">{profile.role === "admin" ? "Admin" : "Member"}</div>
          </div>
        </aside>

        <main className="min-h-screen flex-1">{children}</main>
      </div>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-separator bg-bar blur-bar pb-safe md:hidden">
        <div className="mx-auto flex max-w-lg items-end justify-around px-2 pt-1.5">
          {TABS.map((t) =>
            t.primary ? (
              <Link key={t.href} href={t.href} aria-label="Scan a card" className="press -mt-5 flex flex-col items-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-tint text-white shadow-lg shadow-tint/30">
                  <t.icon className="size-7" strokeWidth={2} />
                </div>
                <span className="mt-0.5 text-[10px] font-medium text-tint">{t.label}</span>
              </Link>
            ) : (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "flex w-16 flex-col items-center gap-0.5 pb-1",
                  isActive(path, t.href) ? "text-tint" : "text-label-2",
                )}
              >
                <t.icon className="size-6" strokeWidth={isActive(path, t.href) ? 2.3 : 1.8} />
                <span className="text-[10px] font-medium">{t.label}</span>
              </Link>
            ),
          )}
        </div>
      </nav>
      <Toaster />
      <OfflineQueueRunner />
    </ProfileCtx.Provider>
  );
}

"use client";
import { createStore, del, entries, set } from "idb-keyval";
import { useEffect, useSyncExternalStore } from "react";

export interface QueuedScan {
  id: string;
  front: string;
  back?: string | null;
  event_id?: string | null;
  lat?: number | null;
  lng?: number | null;
  captured_at: string;
  attempts: number;
  error?: string;
}

const store = typeof window !== "undefined" ? createStore("nomoy", "scan-queue") : (null as never);
let snapshot: QueuedScan[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function refresh() {
  const all = await entries<string, QueuedScan>(store);
  snapshot = all.map(([, v]) => v).sort((a, b) => a.captured_at.localeCompare(b.captured_at));
  emit();
}

export async function enqueueScan(s: Omit<QueuedScan, "id" | "attempts">) {
  const item: QueuedScan = { ...s, id: crypto.randomUUID(), attempts: 0 };
  await set(item.id, item, store);
  await refresh();
  void processQueue();
}

let running = false;
export async function processQueue() {
  if (running || typeof navigator === "undefined" || !navigator.onLine) return;
  running = true;
  try {
    await refresh();
    for (const item of snapshot) {
      if (item.attempts >= 5) continue;
      try {
        const r = await fetch("/api/scan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...item, mode: "create" }),
        });
        if (r.status === 401) break;
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
        await del(item.id, store);
      } catch (e) {
        await set(item.id, { ...item, attempts: item.attempts + 1, error: e instanceof Error ? e.message : String(e) }, store);
      }
      await refresh();
    }
  } finally {
    running = false;
  }
}

export async function retryAll() {
  await refresh();
  for (const it of snapshot) await set(it.id, { ...it, attempts: 0, error: undefined }, store);
  await processQueue();
}

export async function removeQueued(id: string) {
  await del(id, store);
  await refresh();
}

export function useScanQueue() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => [] as QueuedScan[],
  );
}

/** Mounted once in the app shell: processes queued scans whenever we come online. */
export function OfflineQueueRunner() {
  useEffect(() => {
    void refresh().then(processQueue);
    const on = () => void processQueue();
    window.addEventListener("online", on);
    const t = setInterval(on, 60_000);
    return () => {
      window.removeEventListener("online", on);
      clearInterval(t);
    };
  }, []);
  return null;
}

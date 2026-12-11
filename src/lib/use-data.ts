"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const cache = new Map<string, unknown>();
const subs = new Map<string, Set<() => void>>();

/** Invalidate one or more cache keys (prefix match) so mounted views refetch. */
export function invalidate(prefix: string) {
  for (const [k, set] of subs) if (k.startsWith(prefix)) set.forEach((f) => f());
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k);
}

/** Tiny stale-while-revalidate hook. */
export function useData<T>(key: string | null, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(() => (key ? (cache.get(key) as T | undefined) : undefined));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!data);
  const fn = useRef(fetcher);
  fn.current = fetcher;

  const load = useCallback(async () => {
    if (!key) return;
    try {
      const v = await fn.current();
      cache.set(key, v);
      setData(v);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (!key) return;
    setData(cache.get(key) as T | undefined);
    void load();
    const set = subs.get(key) ?? new Set();
    set.add(load);
    subs.set(key, set);
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      set.delete(load);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [key, load]);

  return { data, error, loading: loading && data === undefined, reload: load, setData };
}

/** Unwrap a supabase response or throw. */
export function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

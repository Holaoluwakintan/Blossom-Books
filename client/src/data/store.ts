// Tiny reactive store: data hooks re-run when anything changes.
import { useCallback, useEffect, useRef, useState } from "react";

let version = 0;
const listeners = new Set<() => void>();
export function bump() { version++; listeners.forEach((fn) => fn()); }
export function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

const cache = new Map<string, { v: number; data: unknown }>();

/** useData(key, loader): cached async data that refreshes after any mutation. */
export function useData<T>(key: string | null, loader: () => Promise<T>): { data: T | undefined; loading: boolean; error: string | null; reload: () => void } {
  const cached = key ? (cache.get(key) as { v: number; data: T } | undefined) : undefined;
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: string | null }>({ data: cached?.data, loading: !cached, error: null });
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  useEffect(() => subscribe(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    if (!key) { setState({ data: undefined, loading: false, error: null }); return; }
    let alive = true;
    const hit = cache.get(key) as { v: number; data: T } | undefined;
    if (hit) setState({ data: hit.data, loading: false, error: null });
    else setState((s) => ({ ...s, data: undefined, loading: true }));
    if (hit && hit.v === version) return;
    loaderRef.current().then((data) => { if (!alive) return; cache.set(key, { v: version, data }); setState({ data, loading: false, error: null }); })
      .catch((e: unknown) => { if (!alive) return; setState({ data: undefined, loading: false, error: e instanceof Error ? e.message : String(e) }); });
    return () => { alive = false; };
  }, [key, tick]);
  const reload = useCallback(() => { if (key) cache.delete(key); setTick((t) => t + 1); }, [key]);
  return { ...state, reload };
}

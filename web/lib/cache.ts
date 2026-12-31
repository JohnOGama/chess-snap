'use client';

import { useEffect, useSyncExternalStore } from 'react';

const all: { clear(): void }[] = [];

/**
 * A cached endpoint: paints the last answer at once (kept in localStorage), refreshes in the
 * background each time a component using it mounts, and shares one request between callers.
 * `persist` picks what may be stored in the browser (strip anything secret). Display only:
 * the server stays the authority for everything.
 */
export function cached<T>(key: string, load: () => Promise<T | null>, persist: (value: T) => unknown = (v) => v) {
  const storageKey = `chess-snap:${key}`;
  let value: T | null = null;
  let hydrated = false;
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  function snapshot(): T | null {
    if (!hydrated) {
      hydrated = true;
      try {
        value = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      } catch {
        value = null;
      }
    }
    return value;
  }

  function set(next: T | null) {
    value = next;
    try {
      if (next === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(persist(next)));
    } catch {}
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  /** Re-fetches now. Calls made while one is running share it. A failed fetch keeps the old value. */
  function refresh(): Promise<void> {
    inflight ??= load()
      .then((next) => {
        if (next !== null) set(next);
      })
      .catch(() => {})
      .finally(() => (inflight = null));
    return inflight;
  }

  function use() {
    const current = useSyncExternalStore(subscribe, snapshot, () => null);
    useEffect(() => {
      refresh();
    }, []);
    return current;
  }

  const entry = { use, refresh, set, get: snapshot, clear: () => set(null) };
  all.push(entry);
  return entry;
}

/** Something else kept for the account (e.g. game history) that sign-out must also forget. */
export function clearOnSignOut(clear: () => void) {
  all.push({ clear });
}

/** On sign-out: forget every cached answer so the next page never shows the old account. */
export function clearAllCaches() {
  all.forEach((c) => c.clear());
}

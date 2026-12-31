'use client';

import { useSyncExternalStore } from 'react';

/**
 * Board settings. `quality` (rate every move) is saved in localStorage; `zen` (only the board on
 * screen) is not, so a reload always brings the panels back.
 */
export interface Settings {
  zen: boolean;
  quality: boolean;
}

const KEY = 'chess-snap-settings';
let state: Settings = { zen: false, quality: false };
let loaded = false;
const listeners = new Set<() => void>();
const SERVER: Settings = { zen: false, quality: false };

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    state = { ...state, quality: saved.quality === true };
  } catch {}
}

export function setSettings(change: Partial<Settings>) {
  load();
  state = { ...state, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify({ quality: state.quality }));
  } catch {}
  listeners.forEach((l) => l());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => (load(), state),
    () => SERVER,
  );
}

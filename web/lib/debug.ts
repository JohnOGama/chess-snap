'use client';

import { useEffect, useState } from 'react';

const KEY = 'chess-snap-debug-unlock';

/**
 * Debug panel switch that opens every puzzle level, for trying their scenes. Development only; like
 * `unlocked()` it changes the display, never what the API allows.
 */
export function useUnlockAll(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    const read = () => setOn(localStorage.getItem(KEY) === '1');
    read();
    window.addEventListener(KEY, read);
    return () => window.removeEventListener(KEY, read);
  }, []);
  const set = (next: boolean) => {
    if (next) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(KEY));
  };
  return [on, set];
}

'use client';

import { useEffect, useRef, useState } from 'react';

type Pos = { x: number; y: number };

/**
 * A panel you can drag by its grip and leave anywhere on screen. It starts docked (in the page flow);
 * the first drag lifts it out at the same spot. The spot is saved in localStorage under `key` and kept
 * inside the window; `dock()` puts it back. Phones keep it docked (CSS), where dragging would fight scrolling.
 */
export function useFloating(key: string) {
  const [pos, setPos] = useState<Pos | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const storeKey = `chess-snap-float-${key}`;

  // Keep the panel fully on screen.
  const clamp = (p: Pos): Pos => {
    const el = box.current;
    const w = el?.offsetWidth ?? 0;
    const h = el?.offsetHeight ?? 0;
    return {
      x: Math.min(Math.max(8, p.x), window.innerWidth - w - 8),
      y: Math.min(Math.max(8, p.y), window.innerHeight - h - 8),
    };
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) ?? 'null');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') setPos(saved);
    } catch {}
    const onResize = () => setPos((p) => (p ? clamp(p) : p));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (p: Pos | null) => {
    try {
      if (p) localStorage.setItem(storeKey, JSON.stringify(p));
      else localStorage.removeItem(storeKey);
    } catch {}
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !box.current) return;
    e.preventDefault();
    const start = box.current.getBoundingClientRect();
    const dx = e.clientX - start.left;
    const dy = e.clientY - start.top;
    let last: Pos = { x: start.left, y: start.top };
    setPos(last);
    const move = (ev: PointerEvent) => {
      last = clamp({ x: ev.clientX - dx, y: ev.clientY - dy });
      setPos(last);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      save(last);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return {
    ref: box,
    floating: pos !== null,
    style: pos ? ({ left: pos.x, top: pos.y } as React.CSSProperties) : undefined,
    gripProps: { onPointerDown, onDoubleClick: () => (setPos(null), save(null)) },
    dock: () => (setPos(null), save(null)),
  };
}

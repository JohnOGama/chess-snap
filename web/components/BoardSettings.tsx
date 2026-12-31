'use client';

import { useEffect, useRef, useState } from 'react';
import { setSettings, useSettings } from '../lib/settings';

/** The gear at the top right of the board area: Zen mode and move quality. Esc leaves Zen mode. */
export default function BoardSettings() {
  const s = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  // Leaving the game leaves Zen mode, so other pages never open without their panels.
  useEffect(() => () => setSettings({ zen: false }), []);

  // Zen mode hides the rail and panels through a class on <html>; Esc brings them back.
  useEffect(() => {
    document.documentElement.classList.toggle('zen', s.zen);
    if (!s.zen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSettings({ zen: false });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('zen');
    };
  }, [s.zen]);

  const row = (key: 'zen' | 'quality', label: string, help: string) => (
    <button role="switch" aria-checked={s[key]} className="setting" onClick={() => setSettings({ [key]: !s[key] })}>
      <span>
        <b>{label}</b>
        <small>{help}</small>
      </span>
      <i className="switch" aria-hidden />
    </button>
  );

  return (
    <div className="board-settings" ref={ref}>
      {s.zen && (
        <button className="zen-exit" onClick={() => setSettings({ zen: false })}>
          Leave Zen mode <kbd>Esc</kbd>
        </button>
      )}
      <button className="gear" aria-label="Board settings" aria-expanded={open} title="Board settings" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            d="M10.3 3h3.4l.5 2.4 1.8 1 2.3-.8 1.7 3-1.8 1.6v2.1l1.8 1.6-1.7 3-2.3-.8-1.8 1-.5 2.4h-3.4l-.5-2.4-1.8-1-2.3.8-1.7-3 1.8-1.6v-2.1L3.8 8.6l1.7-3 2.3.8 1.8-1z"
          />
          <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>
      {open && (
        <div className="settings-pop" role="dialog" aria-label="Board settings">
          {row('zen', 'Zen mode', 'Only the board on screen. Esc to leave.')}
          {row('quality', 'Move quality', 'Rate every move: brilliant, great, best… blunder.')}
        </div>
      )}
    </div>
  );
}

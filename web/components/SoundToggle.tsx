'use client';

import { useEffect, useState } from 'react';
import { isMuted, setMuted } from '../lib/sound';

const Speaker = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />
    {muted ? (
      <path stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="m16 9 5 6m0-6-5 6" />
    ) : (
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
    )}
  </svg>
);

/** Mute switch. `compact` is the icon-and-label version for the app rail, `row` the phone menu's row with a switch. */
export default function SoundToggle({ compact = false, row = false }: { compact?: boolean; row?: boolean }) {
  const [muted, setState] = useState(false);
  useEffect(() => setState(isMuted()), []);
  const toggle = () => {
    setMuted(!muted);
    setState(!muted);
  };

  if (row) {
    return (
      <button className="sheet-row" role="switch" aria-checked={!muted} onClick={toggle}>
        <Speaker muted={muted} />
        Sound
        <span className="switch" aria-hidden />
      </button>
    );
  }
  if (compact) {
    return (
      <button className="rail-item" aria-pressed={!muted} aria-label={muted ? 'Sound off' : 'Sound on'} onClick={toggle}>
        <Speaker muted={muted} />
        <span>{muted ? 'Muted' : 'Sound'}</span>
      </button>
    );
  }
  return (
    <button className="sound-toggle" aria-pressed={!muted} onClick={toggle}>
      <span aria-hidden>{muted ? '🔇' : '🔊'}</span> Sound {muted ? 'off' : 'on'}
    </button>
  );
}

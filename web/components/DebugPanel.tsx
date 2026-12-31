'use client';

import { useState } from 'react';
import { SOUNDS } from '../lib/soundList';
import { TIERS } from '../lib/progress';
import { useUnlockAll } from '../lib/debug';
import { QUALITY, type Quality } from '../lib/moveQuality';
import QualityIcon from './QualityIcon';
import Confetti from './Confetti';
import MilestoneCard from './MilestoneCard';
import SoundToggle from './SoundToggle';

/** Floating panel to try sounds and effects. Mounted only in development (see app/layout.tsx). */
export default function DebugPanel() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const [blasts, setBlasts] = useState(0);
  const [badge, setBadge] = useState<number | null>(null);
  const [allOpen, setAllOpen] = useUnlockAll();

  const play = (name: string, run: () => void) => {
    run();
    setLast(name);
  };

  return (
    <div className="debug-panel">
      {/* Full-screen stage so the confetti blasts from the middle of the window. */}
      {blasts > 0 && (
        <div className="dp-stage">
          <Confetti key={blasts} />
        </div>
      )}

      {badge && (
        <div className="dp-stage dp-badge">
          <MilestoneCard key={badge} at={badge} onClose={() => setBadge(null)} />
        </div>
      )}

      {open && (
        <div className="dp-panel" role="dialog" aria-label="Debug panel">
          <section className="dp-section">
            <div className="dp-head">
              <b>Sound</b>
              <SoundToggle />
            </div>
            {['Moves', 'Events'].map((group) => (
              <div key={group}>
                <span className="dp-label">{group}</span>
                <div className="dp-grid">
                  {SOUNDS.filter((s) => s.group === group).map((s) => (
                    <button key={s.name} title={s.what} aria-pressed={last === s.name} onClick={() => play(s.name, s.play)}>
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              className="dp-wide"
              onClick={() => SOUNDS.forEach((s, i) => setTimeout(() => play(s.name, s.play), i * 700))}
            >
              Play all sounds
            </button>
          </section>

          <section className="dp-section">
            <div className="dp-head">
              <b>General</b>
            </div>
            <div className="dp-grid">
              <button
                title="The blast shown when a puzzle is solved"
                aria-pressed={last === 'Confetti'}
                onClick={() => play('Confetti', () => setBlasts((n) => n + 1))}
              >
                Confetti
              </button>
            </div>
            <span className="dp-label">Puzzles</span>
            <button
              className="dp-wide"
              title="Open every puzzle level, to see each level's scene (this browser only)"
              aria-pressed={allOpen}
              onClick={() => setAllOpen(!allOpen)}
            >
              {allOpen ? 'All levels unlocked' : 'Unlock all levels'}
            </button>
            <span className="dp-label">Streak badges</span>
            <div className="dp-grid">
              {TIERS.map((t) => (
                <button key={t.at} title={t.name} aria-pressed={badge === t.at} onClick={() => setBadge(t.at)}>
                  {t.at}
                </button>
              ))}
            </div>
            <span className="dp-label">Move ratings</span>
            <ul className="dp-ratings">
              {(Object.keys(QUALITY) as Quality[]).map((q) => (
                <li key={q} style={{ color: QUALITY[q].color }}>
                  <QualityIcon quality={q} size={22} />
                  {QUALITY[q].label}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <button className="dp-fab" aria-expanded={open} onClick={() => setOpen(!open)} title="Debug panel">
        <span aria-hidden>{open ? '×' : '♪'}</span>
      </button>
    </div>
  );
}

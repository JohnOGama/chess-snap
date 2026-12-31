'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { daysLeft, fullPlan, useMe } from '../lib/useMe';
import AccountMenu from './AccountMenu';
import MoreSheet from './MoreSheet';
import SoundToggle from './SoundToggle';
import ThemeToggle from './ThemeToggle';
import TrailLoading from './TrailLoading';

/** What the stage says while a rail page opens. */
const OPENING: Record<string, string> = {
  '/': 'Loading the board…',
  '/puzzles': 'Loading puzzles…',
  '/profile': 'Loading your profile…',
};

const icons = {
  snap: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M4 8h3l1.5-2.5h7L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3 12h9V3M12 12h9v9h-9z" fill="currentColor" opacity="0.9" />
    </svg>
  ),
  puzzles: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        d="M5 8h3.2a2.3 2.3 0 1 1 4.6 0H16v3.2a2.3 2.3 0 1 1 0 4.6V19H5v-3.2a2.3 2.3 0 1 0 0-4.6z"
      />
    </svg>
  ),
  profile: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="8.5" r="3.8" />
        <path d="M4.5 20c.9-3.7 3.8-6 7.5-6s6.6 2.3 7.5 6" />
      </g>
    </svg>
  ),
  pro: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10z" />
    </svg>
  ),
  more: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <g fill="currentColor">
        <circle cx="5.5" cy="12" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="18.5" cy="12" r="1.8" />
      </g>
    </svg>
  ),
  flame: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2c1 3.5-1.5 5-1.5 8 0 1.4 1 2.5 2.2 2.5 1.6 0 2.3-1.4 2-3.3C17.4 11 19 13.4 19 16a7 7 0 0 1-14 0c0-4.6 4.5-7 7-14z"
      />
    </svg>
  ),
};

/**
 * Full-window app frame for / (Snap), /puzzles and /p: a top bar (`.rail`) with the pages, dark mode,
 * sound and account (on phones those three move into the More sheet); the page fills the rest.
 */
/** `bar={false}` leaves the top bar out: the home view draws its own landing nav. */
export default function AppShell({ children, bar = true }: { children: React.ReactNode; bar?: boolean }) {
  const path = usePathname();
  const { me } = useMe();
  // The rail page being opened: shown at once on the click, since the page itself can take a moment
  // to arrive (its code, and in development its compile). Cleared when it is there.
  const [going, setGoing] = useState<string | null>(null);
  // Phones only: the "More" sheet with settings and account, in place of the rail's lower half.
  const [more, setMore] = useState(false);
  const closeMore = useCallback(() => setMore(false), []);
  useEffect(() => {
    setGoing(null);
    setMore(false);
  }, [path]);
  const here = (href: string) => path === href || (href !== '/' && path.startsWith(`${href}/`));

  const item = (href: string, label: string, icon: React.ReactNode) => (
    <Link
      href={href}
      className={`rail-item rail-${label.toLowerCase()}`}
      aria-current={(going ? going === href : here(href)) ? 'page' : undefined}
      onClick={(e) => {
        // A plain click on another page; modified clicks open a new tab and leave this one as it is.
        if (!here(href) && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setGoing(href);
      }}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );

  return (
    <div className={bar ? 'shell' : 'shell bare'}>
      {bar && (
      <nav className="rail" aria-label="Main">
        <Link href="/" className="rail-brand" aria-label="Chess Snap home">
          <span className="mark" aria-hidden>♞</span>
          <span className="rail-name">Chess Snap</span>
        </Link>
        {item('/', 'Snap', icons.snap)}
        {item('/puzzles', 'Puzzles', icons.puzzles)}
        {/* Trial and unlocked accounts only; on phones it sits in the More sheet to keep the bar short. */}
        {fullPlan(me?.plan) && item('/profile', 'Profile', icons.profile)}
        <span className="rail-gap" />
        {/* The trial countdown, on every app page and on phones too; a click opens the unlock page. */}
        {me?.plan === 'trial' && me.trialUntil && (
          <Link href="/pricing" className="trial-chip" title="Unlock Chess Snap to keep it after the trial">
            <span className="trial-word">Free trial: </span>
            <b>{daysLeft(me.trialUntil)}</b> {daysLeft(me.trialUntil) === 1 ? 'day' : 'days'} left
          </Link>
        )}
        {/* Settings and account; on phones they move into the More sheet so the bar holds pages only. */}
        <div className="rail-desk">
          <ThemeToggle />
          <SoundToggle compact />
          <span className="rail-account">
            <AccountMenu />
          </span>
        </div>
        <button
          className="rail-item rail-more"
          aria-haspopup="dialog"
          aria-expanded={more}
          onClick={() => setMore(true)}
        >
          {icons.more}
          <span>More</span>
        </button>
      </nav>
      )}
      <main className="shell-main">
        {children}
        {going && (
          <div className="shell-going">
            {going === '/puzzles' ? (
              // The puzzles page's own first look, so its loader takes over without a jump.
              <div className="layout">
                <div className="board path-board">
                  <TrailLoading />
                </div>
                <aside />
              </div>
            ) : (
              <TrailLoading piece="wN" label={OPENING[going] ?? 'Loading…'} />
            )}
          </div>
        )}
      </main>
      {more && <MoreSheet onClose={closeMore} />}
    </div>
  );
}

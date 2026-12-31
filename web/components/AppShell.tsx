'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { streakNote } from '../lib/progress';
import { useMe } from '../lib/useMe';
import { useProgress } from '../lib/useProgress';
import AccountMenu from './AccountMenu';
import ChallengeToast from './ChallengeToast';
import MoreSheet from './MoreSheet';
import TestModeBanner from './TestModeBanner';
import SoundToggle from './SoundToggle';
import ThemeToggle from './ThemeToggle';
import TrailLoading from './TrailLoading';

/** What the stage says while a rail page opens. */
const OPENING: Record<string, string> = {
  '/home': 'Loading home…',
  '/play': 'Loading the board…',
  '/puzzles': 'Loading puzzles…',
  '/profile': 'Loading your profile…',
};

// Filled game icons, each in its page's colour (set in CSS); our own drawings.
const icons = {
  home: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" d="M12 3.2 2.8 10.6a1 1 0 0 0 1.3 1.6l.9-.7V19a2 2 0 0 0 2 2h3v-5.5h4V21h3a2 2 0 0 0 2-2v-7.5l.9.7a1 1 0 0 0 1.3-1.6z" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" opacity="0.35" />
      <path d="M7 3h5v9H3V7a4 4 0 0 1 4-4zM12 12h9v5a4 4 0 0 1-4 4h-5z" fill="currentColor" />
    </svg>
  ),
  puzzles: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" d="M5 8h3.2a2.3 2.3 0 1 1 4.6 0H16v3.2a2.3 2.3 0 1 1 0 4.6V19H5v-3.2a2.3 2.3 0 1 0 0-4.6z" />
    </svg>
  ),
  profile: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <g fill="currentColor">
        <circle cx="12" cy="8" r="4.2" />
        <path d="M4 20.2C4.8 16 8 13.6 12 13.6s7.2 2.4 8 6.6a.8.8 0 0 1-.8.8H4.8a.8.8 0 0 1-.8-.8z" />
      </g>
    </svg>
  ),
  pro: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" d="M4 18 2.8 7.2l5.2 4 4-6.4 4 6.4 5.2-4L20 18zM4.5 19.5h15V21h-15z" />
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
 * Full-window app frame for /home, /play, /puzzles and /profile: a dark rail (bottom bar on phones) with the
 * pages, your streak, sound and account; the page fills the rest.
 */
/** `banner` puts the test-mode banner across the top (only /play asks for it). */
export default function AppShell({ children, banner = false }: { children: React.ReactNode; banner?: boolean }) {
  const path = usePathname();
  const { me } = useMe();
  const progress = useProgress();
  const streak = progress?.current ?? 0;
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
  const here = (href: string) => path === href || path.startsWith(`${href}/`);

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
    <div className="shell">
      {banner && <TestModeBanner />}
      <nav className="rail" aria-label="Main">
        <Link href="/home" className="rail-brand" aria-label="Chess Snap home">
          <span className="rail-mark">♞</span>
          <span className="rail-word">Chess Snap</span>
        </Link>
        {item('/home', 'Home', icons.home)}
        {item('/play', 'Play', icons.play)}
        {item('/puzzles', 'Puzzles', icons.puzzles)}
        {item('/profile', 'Profile', icons.profile)}
        {me && !me.pro && item('/pricing', 'Pro', icons.pro)}
        <span className="rail-gap" />
        {/* The rail's lower half; on phones it moves into the More sheet so the tab bar holds pages only. */}
        <div className="rail-desk">
          <span className={`rail-item rail-streak${streak ? ' hot' : ''}`} title={streakNote(progress)}>
            {icons.flame}
            <span>{streak}</span>
          </span>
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
      <ChallengeToast />
    </div>
  );
}

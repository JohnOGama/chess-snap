'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { streakNote } from '../lib/progress';
import { useMe } from '../lib/useMe';
import { useProgress } from '../lib/useProgress';
import AccountMenu from './AccountMenu';
import SoundToggle from './SoundToggle';
import ThemeToggle from './ThemeToggle';

const icons = {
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
  friends: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="9" cy="8.5" r="3.2" />
        <path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8" />
        <path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c1.6.6 2.7 2.1 3 4.4" />
      </g>
    </svg>
  ),
  stats: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" d="M5 19V11M12 19V5M19 19v-6" />
    </svg>
  ),
  pro: (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10z" />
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
 * Full-window app frame for /play and /puzzles: a dark rail (bottom bar on phones) with the
 * pages, your streak, sound and account; the page fills the rest.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { me } = useMe();
  const progress = useProgress();
  const streak = progress?.current ?? 0;

  const item = (href: string, label: string, icon: React.ReactNode) => (
    <Link
      href={href}
      className={`rail-item rail-${label.toLowerCase()}`}
      aria-current={path === href || path.startsWith(`${href}/`) ? 'page' : undefined}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );

  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <Link href="/" className="rail-brand" aria-label="Chess Snap home">
          ♞
        </Link>
        {item('/play', 'Play', icons.play)}
        {item('/puzzles', 'Puzzles', icons.puzzles)}
        {item('/friends', 'Friends', icons.friends)}
        {item('/stats', 'Stats', icons.stats)}
        {me && !me.pro && item('/pricing', 'Pro', icons.pro)}
        <span className="rail-gap" />
        <span
          className={`rail-item rail-streak${streak ? ' hot' : ''}`}
          title={streakNote(progress)}
        >
          {icons.flame}
          <span>{streak}</span>
        </span>
        <ThemeToggle />
        <SoundToggle compact />
        <span className="rail-account">
          <AccountMenu />
        </span>
      </nav>
      <main className="shell-main">{children}</main>
    </div>
  );
}

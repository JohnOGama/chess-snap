'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { streakNote } from '../lib/progress';
import { useMe } from '../lib/useMe';
import { useProgress } from '../lib/useProgress';
import { signOut } from './AccountMenu';
import { AppCredits } from './FooterLinks';
import SoundToggle from './SoundToggle';
import { FLAME } from './Stats';
import ThemeToggle from './ThemeToggle';
import Who from './Who';

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);
const CROWN = 'M4 17 3 7l5 4 4-6 4 6 5-4-1 10z';
const PERSON = 'M12 12.3a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6zM4.5 20c.9-3.7 3.8-6 7.5-6s6.6 2.3 7.5 6';
const LEAVE = 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10';
const ENTER = 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 16l4-4-4-4M13 12H3';

/**
 * The phone tab bar's "More": who you are and your streak, dark mode and sound, Pro and your
 * account, then the legal links and credits, in a sheet from the bottom.
 */
export default function MoreSheet({ onClose }: { onClose: () => void }) {
  const { me } = useMe();
  const progress = useProgress();
  const sheet = useRef<HTMLDivElement>(null);

  // Focus goes into the sheet; Esc closes it.
  useEffect(() => {
    sheet.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const user = me?.user;
  const name = user ? user.name || user.email.split('@')[0] : null;
  const streak = progress?.current ?? 0;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheet}
        className="more-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="More"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-who">
          <Who name={name} />
          <span className="sheet-name">
            <b>
              {name ?? 'Guest'}
              {me?.pro && <span className="pro-chip">Pro</span>}
            </b>
            <span className="muted small">{user ? user.email : 'Sign in to keep your games on every device.'}</span>
          </span>
          <span className={`sheet-streak${streak ? ' hot' : ''}`} title={streakNote(progress)}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <path fill="currentColor" d={FLAME} />
            </svg>
            {streak}
          </span>
        </div>

        <div className="sheet-group">
          <ThemeToggle row />
          <SoundToggle row />
        </div>

        {me && (
          <div className="sheet-group">
            {!me.pro && (
              <Link href="/pricing" className="sheet-row" onClick={onClose}>
                {icon(CROWN)}
                Go Pro
              </Link>
            )}
            {user ? (
              <>
                <Link href="/account" className="sheet-row" onClick={onClose}>
                  {icon(PERSON)}
                  Account
                </Link>
                <button className="sheet-row" onClick={signOut}>
                  {icon(LEAVE)}
                  Sign out
                </button>
              </>
            ) : (
              <Link href="/signin" className="sheet-row" onClick={onClose}>
                {icon(ENTER)}
                Sign in
              </Link>
            )}
          </div>
        )}

        <AppCredits />
      </div>
    </div>
  );
}

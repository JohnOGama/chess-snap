'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { useHistory, type PlayedGame } from '../lib/history';
import { localDay } from '../lib/progress';
import BackButton from './BackButton';
import Game from './Game';

const KIND = { computer: 'Vs computer', friend: 'Same device', online: 'Online', puzzle: 'Puzzle' };
const RESULT = { win: 'Win', loss: 'Loss', draw: 'Draw' };
const FILTERS = { all: 'All', games: 'Games', puzzles: 'Puzzles' } as const;
type Filter = keyof typeof FILTERS;

const ICONS: Record<PlayedGame['kind'], React.ReactNode> = {
  computer: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <rect x="4" y="5" width="16" height="11" rx="2.5" />
      <path d="M9 20h6M12 16v4" strokeLinecap="round" />
    </g>
  ),
  friend: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.6c1.6.6 2.7 2.1 3 4.4" />
    </g>
  ),
  online: (
    <g fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16M12 4c2.4 2.3 3.4 5 3.4 8s-1 5.7-3.4 8c-2.4-2.3-3.4-5-3.4-8s1-5.7 3.4-8z" />
    </g>
  ),
  puzzle: (
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      d="M5 8h3.2a2.3 2.3 0 1 1 4.6 0H16v3.2a2.3 2.3 0 1 1 0 4.6V19H5v-3.2a2.3 2.3 0 1 0 0-4.6z"
    />
  ),
};

/** "Today", "Yesterday", the weekday this past week, else the date. */
function dayLabel(at: number) {
  const d = new Date(at);
  const ago = Math.round((new Date(localDay()).getTime() - new Date(localDay(d)).getTime()) / 86_400_000);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
}

const noop = () => () => {};
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A past game or puzzle (`/profile?game=`), replayed in `Game` to review; back goes to the games tab. */
export function GameReview({ id }: { id: string }) {
  const games = useHistory();
  const router = useRouter();
  const open = games.find((g) => g.id === id);
  // The server render has no history; wait for the browser's before saying the game is missing.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  if (!open && !hydrated) return null;
  if (!open) {
    return (
      <div className="shell-page">
        <section className="card">
          <h2>Game not found</h2>
          <p className="muted">It may have been played on another device while signed out.</p>
          <Link href="/profile?tab=games" className="pill dark-solid">See your games</Link>
        </section>
      </div>
    );
  }
  return (
    <>
      <div className="stage-top">
        <BackButton onBack={() => router.push('/profile?tab=games')} />
      </div>
      <Game
        key={open.id}
        fen={open.fen}
        review={{ moves: open.moves, you: open.you, vs: open.kind === 'computer' ? 'computer' : 'friend' }}
      />
    </>
  );
}

/** One row per game: kind, opponent, how it ended, time and result; a click opens it to review. */
export function HistoryRows({ games, date }: { games: PlayedGame[]; date?: boolean }) {
  return (
    <ul className="history">
      {games.map((g) => (
        <li key={g.id}>
          <Link href={`/profile?game=${encodeURIComponent(g.id)}`}>
            <span className={`kind ${g.kind}`} title={KIND[g.kind]}>
              <svg viewBox="0 0 24 24" aria-hidden>
                {ICONS[g.kind]}
              </svg>
            </span>
            <span className="history-main">
              <b>{g.against}</b>
              <span className="muted small">
                {sentence(g.reason)} · {Math.ceil(g.moves.length / 2)} {Math.ceil(g.moves.length / 2) === 1 ? 'move' : 'moves'}
                {g.kind !== 'puzzle' && ` · as ${g.you === 'w' ? 'White' : 'Black'}`}
              </span>
            </span>
            <span className="muted small history-time">
              {date
                ? new Date(g.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
                : new Date(g.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
            </span>
            <span className={`history-result ${g.result}`}>{RESULT[g.result]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Nothing played yet: one line and a way to start. */
export function NoGames() {
  return (
    <section className="card">
      <h2>No games yet</h2>
      <p className="muted">Finish a game or a puzzle and it shows up here.</p>
      <Link href="/play" className="pill dark-solid">Play a game</Link>
    </section>
  );
}

/** Every finished game and puzzle in this browser, by day, with filters and a won/drawn/lost bar. */
export function HistoryList() {
  const games = useHistory();
  const [filter, setFilter] = useState<Filter>('all');
  if (!games.length) return <NoGames />;

  const shown = games.filter((g) => filter === 'all' || (filter === 'puzzles') === (g.kind === 'puzzle'));
  const count = (r: PlayedGame['result']) => shown.filter((g) => g.result === r).length;
  const days: { label: string; games: PlayedGame[] }[] = [];
  for (const g of shown) {
    const label = dayLabel(g.at);
    if (days.at(-1)?.label === label) days.at(-1)!.games.push(g);
    else days.push({ label, games: [g] });
  }

  return (
    <>
      <div className="history-bar">
        <div className="segmented" role="group" aria-label="Show">
          {(Object.keys(FILTERS) as Filter[]).map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {FILTERS[f]}
            </button>
          ))}
        </div>
        <div className="history-sum" aria-label={`${count('win')} wins, ${count('draw')} draws, ${count('loss')} losses`}>
          <span className="sum-bar" aria-hidden>
            <i className="win" style={{ flexGrow: count('win') }} />
            <i className="draw" style={{ flexGrow: count('draw') }} />
            <i className="loss" style={{ flexGrow: count('loss') }} />
          </span>
          <span className="muted small">
            <b className="win">{count('win')}</b> won · <b>{count('draw')}</b> drawn · <b className="loss">{count('loss')}</b> lost
          </span>
        </div>
      </div>

      {days.map((day) => (
        <section key={day.label} className="history-day">
          <h2>{day.label}</h2>
          <HistoryRows games={day.games} />
        </section>
      ))}
      {!shown.length && <p className="muted history-none">Nothing here yet.</p>}
    </>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useHistory } from '../lib/history';
import { LEVELS, type Puzzle } from '../lib/puzzleLevels';
import { localDay, percent, streakNote, TIERS } from '../lib/progress';
import { useProgress, useSolved } from '../lib/useProgress';
import StreakBadge from './StreakBadge';

const FILES = 'abcdefgh';

export const FLAME =
  'M12 2c1 3.5-1.5 5-1.5 8 0 1.4 1 2.5 2.2 2.5 1.6 0 2.3-1.4 2-3.3C17.4 11 19 13.4 19 16a7 7 0 0 1-14 0c0-4.6 4.5-7 7-14z';

/** Your streak and stats (zeros until they load) and the next badge to earn. */
function useStreak() {
  const p = useProgress();
  const s = p ?? { current: 0, best: 0, games: 0, mates: 0, puzzles: 0, solved: 0, playedToday: false, skipsLeft: 0 };
  return { s, next: TIERS.find((t) => t.at > s.best) };
}

/** The streak, how close the next badge is, and the checkmate and puzzle percentages. */
export function StreakCard() {
  const { s, next } = useStreak();
  return (
    <section className={`card streak-card${s.current ? ' hot' : ''}`}>
      <div className="streak-now">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path fill="currentColor" d={FLAME} />
        </svg>
        <b>{s.current}</b>
        <span>day streak</span>
      </div>
      <p className="muted">{streakNote(s)}</p>

      {next && (
        <div className="next-badge">
          <StreakBadge tier={next} size={52} />
          <div>
            <span>
              <b>{next.name}</b> in {next.at - s.current} {next.at - s.current === 1 ? 'day' : 'days'}
            </span>
            <span className="level-progress">
              <i style={{ width: `${Math.min(100, (s.current / next.at) * 100)}%` }} />
            </span>
          </div>
        </div>
      )}

      <dl className="ratios">
        <div>
          <dt>Checkmates</dt>
          <dd>
            <b>{percent(s.mates, s.games)}%</b> {s.mates} of {s.games} games
          </dd>
          <span className="level-progress">
            <i style={{ width: `${percent(s.mates, s.games)}%` }} />
          </span>
        </div>
        <div>
          <dt>Puzzles solved</dt>
          <dd>
            <b>{percent(s.solved, s.puzzles)}%</b> {s.solved} of {s.puzzles} tries
          </dd>
          <span className="level-progress">
            <i style={{ width: `${percent(s.solved, s.puzzles)}%` }} />
          </span>
        </div>
      </dl>
    </section>
  );
}

/** The last 64 days as a chessboard: one square a day, oldest at a8, today at h1. */
export function DaysCard() {
  const history = useHistory();
  // Counted from the game history, so nothing new is stored.
  const perDay = new Map<string, number>();
  for (const g of history) {
    const day = localDay(new Date(g.at));
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const days = Array.from({ length: 64 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (63 - i));
    return { date: d, count: perDay.get(localDay(d)) ?? 0 };
  });
  const played = days.filter((d) => d.count).length;

  return (
    <section className="card days-card">
      <h2>Last 64 days</h2>
      <div className="days-board" role="img" aria-label={`You played on ${played} of the last 64 days.`}>
        {days.map(({ date, count }, i) => (
          <span
            key={i}
            className={`${(Math.floor(i / 8) + i) % 2 ? 'dark' : 'light'}${i === 63 ? ' today' : ''}`}
            data-n={Math.min(count, 4) || undefined}
            title={`${FILES[i % 8]}${8 - Math.floor(i / 8)}: ${date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${count ? `${count} finished` : 'nothing played'}`}
          />
        ))}
      </div>
      <p className="muted small">
        <b>{played}</b> of 64 days played. One square a day, today bottom right.
      </p>
    </section>
  );
}

/** How many puzzles of each level are solved, as ringed piece tokens. */
export function LevelsCard() {
  const solved = useSolved() ?? [];
  const [lists, setLists] = useState<Puzzle[][] | null>(null);
  useEffect(() => {
    Promise.all(LEVELS.map((l) => fetch(`/puzzles/${l.key}.json`).then((r) => r.json()))).then(setLists);
  }, []);
  return (
    <section className="card">
      <h2>Puzzles by level</h2>
      <ul className="level-tokens">
        {LEVELS.map((l, i) => {
          const list = lists?.[i] ?? [];
          const done = list.filter((q) => solved.includes(q.id)).length;
          return (
            <li key={l.key}>
              <span className="token" style={{ '--p': list.length ? (done / list.length) * 100 : 0 } as React.CSSProperties}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/sets/cburnett/${l.piece}.svg`} alt="" />
              </span>
              <b>{l.name}</b>
              <span className="muted small">
                {done} of {list.length || 200}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Every streak badge: earned ones in colour, the next one with how far along it is. */
export function BadgesCard() {
  const { s, next } = useStreak();
  return (
    <section className="card">
      <h2>Streak badges</h2>
      <p className="muted">
        Finish a game or puzzle each day to earn them; you can miss up to 3 days in a row. Your best so far: {s.best}.
      </p>
      <div className="badge-wall">
        {TIERS.map((t) => (
          <figure key={t.at} className={s.best >= t.at ? 'earned' : t === next ? 'locked next' : 'locked'}>
            <StreakBadge tier={t} size={84} />
            <figcaption>
              {t.name}
              <span>{s.best >= t.at ? 'Earned' : t === next ? `${s.current} of ${t.at} days` : `${t.at} days`}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

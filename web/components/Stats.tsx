'use client';

import { useEffect, useState } from 'react';
import { useHistory } from '../lib/history';
import { LEVELS, type Puzzle } from '../lib/puzzleLevels';
import Link from 'next/link';
import { challengeStats, localDay, percent, streakNote, TIERS } from '../lib/progress';
import { useProgress, useSolved } from '../lib/useProgress';
import StreakBadge from './StreakBadge';

const FILES = 'abcdefgh';

export const FLAME =
  'M12 2c1 3.5-1.5 5-1.5 8 0 1.4 1 2.5 2.2 2.5 1.6 0 2.3-1.4 2-3.3C17.4 11 19 13.4 19 16a7 7 0 0 1-14 0c0-4.6 4.5-7 7-14z';

export interface StreakStats {
  current: number;
  best: number;
  games: number;
  mates: number;
  puzzles: number;
  solved: number;
  playedToday: boolean;
  skipsLeft: number;
  /** Elo from puzzle results; null until the first rated puzzle. */
  puzzleRating: number | null;
}

/** Your streak and stats (zeros until they load). */
export function useStreak(): StreakStats {
  return useProgress() ?? { current: 0, best: 0, games: 0, mates: 0, puzzles: 0, solved: 0, playedToday: false, skipsLeft: 0, puzzleRating: null };
}

/** Your streak card. */
export function StreakCard() {
  const s = useStreak();
  return <StreakView s={s} note={streakNote(s)} />;
}

/** The streak, how close the next badge is, and the checkmate and puzzle percentages (yours or a shared profile's). */
export function StreakView({ s, note }: { s: StreakStats; note: string }) {
  const next = TIERS.find((t) => t.at > s.best);
  return (
    <section className={`card streak-card${s.current ? ' hot' : ''}`}>
      <div className="streak-now">
        <svg viewBox="0 0 24 24" aria-hidden>
          <path fill="currentColor" d={FLAME} />
        </svg>
        <b>{s.current}</b>
        <span>day streak</span>
      </div>
      <p className="muted">{note}</p>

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

/** A position as a small picture: the board part of a FEN, white at the bottom. */
function FenMini({ fen }: { fen: string }) {
  const cells = fen.split(' ')[0].replace(/\d/g, (n) => '.'.repeat(Number(n))).replace(/\//g, '');
  return (
    <div className="fen-mini" aria-hidden>
      {[...cells].map((c, i) => (
        <span key={i} className={(Math.floor(i / 8) + (i % 8)) % 2 ? 'dk' : 'lt'}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {c !== '.' && <img src={`/sets/cburnett/${c === c.toUpperCase() ? 'w' : 'b'}${c.toUpperCase()}.svg`} alt="" />}
        </span>
      ))}
    </div>
  );
}

/**
 * Challenges (screenshots, shared and created puzzles, counted from history): the overall solve rate,
 * then every position with its attempts, wins and own percentage, newest first.
 */
export function ChallengesCard() {
  return <ChallengesView games={useHistory()} mine />;
}

/** `mine`: your own (Play again); else a shared profile's, whose positions a visitor can try. */
export function ChallengesView({ games, mine }: { games: Parameters<typeof challengeStats>[0]; mine?: boolean }) {
  const c = challengeStats(games);
  const rate = percent(c.wins, c.attempts);
  return (
    <section className="card challenges-card">
      <h2>Screenshot challenges</h2>
      <div className="challenge-total">
        <b>{rate}%</b>
        <span>
          solved overall: {c.wins} {c.wins === 1 ? 'win' : 'wins'} in {c.attempts} {c.attempts === 1 ? 'attempt' : 'attempts'}, {c.solved} of {c.list.length} {c.list.length === 1 ? 'position' : 'positions'} solved
        </span>
      </div>
      <span className="level-progress">
        <i style={{ width: `${rate}%` }} />
      </span>
      {c.list.length ? (
        <ul className="challenge-list">
          {c.list.map((ch) => (
            <li key={ch.fen}>
              <FenMini fen={ch.fen} />
              <div className="challenge-info">
                <b className={ch.wins ? 'won' : undefined}>{ch.wins ? 'Solved' : 'Not solved yet'}</b>
                <span className="muted small">
                  {ch.wins} of {ch.attempts} {ch.attempts === 1 ? 'attempt' : 'attempts'} won · {new Date(ch.last).toLocaleDateString()}
                </span>
                <span className="level-progress">
                  <i style={{ width: `${percent(ch.wins, ch.attempts)}%` }} />
                </span>
              </div>
              <strong>{percent(ch.wins, ch.attempts)}%</strong>
              <Link className="pill light" href={`/p?fen=${encodeURIComponent(ch.fen)}${mine ? '&again=1' : ''}`}>
                {mine ? 'Play again' : 'Try it'}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          {mine ? (
            <>
              Snap a screenshot and play it to the end: each one you finish shows here. <Link href="/">Snap one</Link>
            </>
          ) : (
            'No screenshot challenges yet.'
          )}
        </p>
      )}
    </section>
  );
}

/** The last 64 days as a chessboard: one square a day, oldest at a8, today at h1. */
export function DaysCard() {
  // Counted from the game history, so nothing new is stored.
  return <DaysView at={useHistory().map((g) => g.at)} />;
}

/** The days board from the times games were finished (milliseconds), in the viewer's own days. */
export function DaysView({ at }: { at: number[] }) {
  const perDay = new Map<string, number>();
  for (const t of at) {
    const day = localDay(new Date(t));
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
      <div className="days-board" role="img" aria-label={`Played on ${played} of the last 64 days.`}>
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
  const s = useStreak();
  const next = TIERS.find((t) => t.at > s.best);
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

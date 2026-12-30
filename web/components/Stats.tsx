'use client';

import { useEffect, useState } from 'react';
import { LEVELS, type Puzzle } from '../lib/puzzleLevels';
import { percent, streakNote, TIERS } from '../lib/progress';
import { useProgress, useSolved } from '../lib/useProgress';
import StreakBadge from './StreakBadge';

/** Your streak, games, puzzles by level, and every streak badge (earned ones in colour). */
export default function Stats() {
  const p = useProgress();
  const solved = useSolved() ?? [];
  const [lists, setLists] = useState<Puzzle[][] | null>(null);
  useEffect(() => {
    Promise.all(LEVELS.map((l) => fetch(`/puzzles/${l.key}.json`).then((r) => r.json()))).then(setLists);
  }, []);
  const s = p ?? { current: 0, best: 0, games: 0, mates: 0, puzzles: 0, solved: 0, playedToday: false, skipsLeft: 0 };

  return (
    <div className="shell-page">
      <header className="page-head">
        <h1>Stats</h1>
        <p>Every finished game and puzzle counts, against the computer, a friend or online.</p>
      </header>

      <div className="stat-tiles">
        <div className={`tile streak${s.current ? ' hot' : ''}`}>
          <span>Day streak</span>
          <b>{s.current}</b>
          <small>{streakNote(s)}</small>
        </div>
        <div className="tile">
          <span>Checkmates</span>
          <b>{percent(s.mates, s.games)}%</b>
          <small>{s.mates} of {s.games} games</small>
        </div>
        <div className="tile">
          <span>Puzzles solved</span>
          <b>{percent(s.solved, s.puzzles)}%</b>
          <small>{s.solved} of {s.puzzles} tries</small>
        </div>
      </div>

      <section className="card">
        <h2>Puzzles by level</h2>
        <ul className="level-bars">
          {LEVELS.map((l, i) => {
            const list = lists?.[i] ?? [];
            const done = list.filter((q) => solved.includes(q.id)).length;
            return (
              <li key={l.key}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/sets/cburnett/${l.piece}.svg`} alt="" />
                <b>{l.name}</b>
                <span className="level-progress">
                  <i style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
                </span>
                <span className="muted small">{done} / {list.length || 200}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h2>Streak badges</h2>
        <p>Finish a game or puzzle each day to earn them; you can miss up to 3 days in a row. Your best so far: {s.best}.</p>
        <div className="badge-wall">
          {TIERS.map((t) => (
            <figure key={t.at} className={s.best >= t.at ? 'earned' : 'locked'}>
              <StreakBadge tier={t} size={84} />
              <figcaption>
                {t.name}
                <span>{s.best >= t.at ? 'Earned' : `${t.at} days`}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}

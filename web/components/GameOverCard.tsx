'use client';

import type { Color } from 'chess.js';
import type { Outcome } from '../lib/kings';
import { QUALITY, type Quality, type SideReport } from '../lib/moveQuality';
import Link from 'next/link';
import QualityIcon from './QualityIcon';

export interface GameReport {
  w: SideReport;
  b: SideReport;
  /** Moves rated so far, out of all moves: the report fills in as the engine works. */
  rated: number;
  total: number;
}

/** The report's rows: the three highest ratings that either side made at least once, best first. */
const top3 = (r: GameReport) => (Object.keys(QUALITY) as Quality[]).filter((q) => r.w.counts[q] || r.b.counts[q]).slice(0, 3);

/**
 * Shown over the board when a game ends: who won and how, then the game report (accuracy and how many
 * moves of each rating, per side). `you` is your side, or null to name the colours (a friend on the
 * same device, or a spectator).
 */
export default function GameOverCard({
  end,
  you,
  them = 'Computer',
  report,
  onClose,
  onAgain,
  signIn,
}: {
  end: Outcome;
  you: Color | null;
  /** The other player's name in the report, when one side is yours. */
  them?: string;
  report?: GameReport;
  onClose: () => void;
  onAgain?: () => void;
  /** Signed out: ask to sign in so the stats are kept. */
  signIn?: boolean;
}) {
  const side = (c: Color) => (c === 'w' ? 'White' : 'Black');
  const kind = end.winner === null ? 'draw' : you === null || end.winner === you ? 'win' : 'loss';
  const title = end.winner === null ? 'Draw' : you === null ? `${side(end.winner)} wins` : kind === 'win' ? 'You win' : 'You lose';
  const how = end.reason === 'resigned' ? 'by resignation' : `by ${end.reason}`;
  // Your king (toppled when you lose), or the winning king when no side is yours.
  const piece = end.winner === null ? 'wK' : `${you ?? end.winner}K`;

  // Your column first; otherwise White, then Black.
  const left: Color = you ?? 'w';
  const right: Color = left === 'w' ? 'b' : 'w';
  const name = (c: Color) => (you === null ? side(c) : c === you ? 'You' : them);
  const done = report && report.rated >= report.total;

  return (
    <>
      <div className="solved-dim" onClick={onClose} />
      <div className={`solved-card game-over game-over-${kind}`} role="status">
        <span className="game-over-mark">
          <img src={`/sets/cburnett/${piece}.svg`} alt="" />
        </span>
        <b>{title}</b>
        <p>{how[0].toUpperCase() + how.slice(1)}.</p>

        {report && report.total > 0 && (
          <section className="report" aria-label="Game report">
            <div className="report-head">
              <span>Game report</span>
              {[left, right].map((c) => (
                <span key={c} className="report-side">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/sets/cburnett/${c}K.svg`} alt="" />
                  {name(c)}
                </span>
              ))}
            </div>
            <div className="report-accuracy">
              <span>Accuracy</span>
              {[left, right].map((c) => (
                <b key={c}>{report[c].accuracy === null ? '–' : `${report[c].accuracy}%`}</b>
              ))}
            </div>
            {!done && (
              <div className="report-progress" aria-live="polite">
                <i style={{ width: `${(report.rated / report.total) * 100}%` }} />
                <span>
                  Analyzing the game… {report.rated} of {report.total} moves
                </span>
              </div>
            )}
            <ul className="report-rows">
              {top3(report).map((q) => (
                <li key={q} style={{ color: QUALITY[q].color }}>
                  <span className="report-label">
                    <QualityIcon quality={q} size={18} />
                    {QUALITY[q].label}
                  </span>
                  {[left, right].map((c) => (
                    <b key={c} className={report[c].counts[q] ? '' : 'zero'}>
                      {report[c].counts[q]}
                    </b>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="game-over-actions">
          <button onClick={onClose}>Review moves</button>
          {onAgain && (
            <button className="primary" onClick={onAgain}>
              Play again
            </button>
          )}
        </div>
        {signIn && (
          <p className="save-note">
            Sign in if you want to save your progress. <Link href="/signin?next=/">Sign in</Link>
          </p>
        )}
      </div>
    </>
  );
}

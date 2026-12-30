'use client';

import type { Color } from 'chess.js';
import type { Outcome } from '../lib/kings';

/**
 * Shown over the board when a game ends: who won and how. `you` is your side, or null to name
 * the winning colour (a friend on the same device, or a spectator).
 */
export default function GameOverCard({
  end,
  you,
  onClose,
  onAgain,
}: {
  end: Outcome;
  you: Color | null;
  onClose: () => void;
  onAgain?: () => void;
}) {
  const side = (c: Color) => (c === 'w' ? 'White' : 'Black');
  const kind = end.winner === null ? 'draw' : you === null || end.winner === you ? 'win' : 'loss';
  const title = end.winner === null ? 'Draw' : you === null ? `${side(end.winner)} wins` : kind === 'win' ? 'You win' : 'You lose';
  const how = end.reason === 'resigned' ? 'by resignation' : `by ${end.reason}`;
  // Your king (toppled when you lose), or the winning king when no side is yours.
  const piece = end.winner === null ? 'wK' : `${you ?? end.winner}K`;
  return (
    <>
      <div className="solved-dim" onClick={onClose} />
      <div className={`solved-card game-over game-over-${kind}`} role="status">
        <span className="game-over-mark">
          <img src={`/sets/cburnett/${piece}.svg`} alt="" />
        </span>
        <b>{title}</b>
        <p>{how[0].toUpperCase() + how.slice(1)}.</p>
        <div className="game-over-actions">
          <button onClick={onClose}>Review moves</button>
          {onAgain && (
            <button className="primary" onClick={onAgain}>
              Play again
            </button>
          )}
        </div>
      </div>
    </>
  );
}

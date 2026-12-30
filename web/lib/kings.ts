import type { Chess, Color, Square } from 'chess.js';

/** Who won and how. `winner` is null for a draw. */
export type Outcome = { winner: Color | null; reason: string };

/** The finished game's outcome from the position alone (online games pass theirs, e.g. resignation). */
export function outcome(chess: Chess): Outcome | null {
  if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient material' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'repetition' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'the 50-move rule' };
  return null;
}

function kingSquare(chess: Chess, color: Color): Square | undefined {
  for (const row of chess.board()) for (const p of row) if (p?.type === 'k' && p.color === color) return p.square;
}

const CHECK = 'radial-gradient(circle, rgba(239, 68, 68, 0.95) 0%, rgba(239, 68, 68, 0.6) 40%, rgba(239, 68, 68, 0) 72%)';

// A small round badge in the king square's top-right corner, drawn as an SVG background.
const badge = (fill: string, glyph: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='82' cy='18' r='15' fill='${fill}' stroke='white' stroke-width='3'/><text x='82' y='25' font-family='Arial,sans-serif' font-weight='700' font-size='19' fill='white' text-anchor='middle'>${glyph}</text></svg>`,
  )}")`;
const WIN = badge('#16a34a', '★');
const LOSE = badge('#dc2626', '#');
const DRAW = badge('#6b7280', '½');

/**
 * Square styles for the kings: a red glow on the king in check, and when the game is over
 * a badge on both kings (green star for the winner, red # for the loser, grey ½ for a draw).
 * Merge after the move highlights so the glow shows over them.
 */
export function kingStyles(chess: Chess, end: Outcome | null = outcome(chess)): Record<string, React.CSSProperties> {
  const styles: Record<string, React.CSSProperties> = {};
  const inCheck = chess.inCheck() ? kingSquare(chess, chess.turn()) : undefined;
  if (inCheck) styles[inCheck] = { backgroundImage: CHECK };
  if (!end) return styles;
  for (const color of ['w', 'b'] as const) {
    const sq = kingSquare(chess, color);
    if (!sq) continue;
    const mark = end.winner === null ? DRAW : end.winner === color ? WIN : LOSE;
    styles[sq] = { backgroundImage: [mark, styles[sq]?.backgroundImage].filter(Boolean).join(', ') };
  }
  return styles;
}

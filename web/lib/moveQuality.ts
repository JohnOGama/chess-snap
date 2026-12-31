/**
 * Move quality from two engine evaluations: the position before the move and after it.
 * Pure functions, so `progress.check.mjs` can test them without an engine.
 */

/** One evaluation, in centipawns for the side to move. `second` is the second-best line (MultiPV 2). */
export interface Eval {
  best: string | null;
  top: number;
  second: number | null;
}

export type Quality = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';

/** Label, notation glyph (for screen readers and plain text) and colour for each rating; icons in QualityIcon.tsx. */
export const QUALITY: Record<Quality, { label: string; glyph: string; color: string; phrase: string }> = {
  brilliant: { label: 'Brilliant', glyph: '!!', color: '#1aaf9f', phrase: 'is brilliant' },
  great: { label: 'Great move', glyph: '!', color: '#5a8fc8', phrase: 'is a great move' },
  best: { label: 'Best move', glyph: '★', color: '#78b13f', phrase: 'is best' },
  excellent: { label: 'Excellent', glyph: '👍', color: '#8cbc4f', phrase: 'is excellent' },
  good: { label: 'Good', glyph: '✓', color: '#8fa98a', phrase: 'is good' },
  book: { label: 'Book', glyph: '📖', color: '#a8865f', phrase: 'is a book move' },
  inaccuracy: { label: 'Inaccuracy', glyph: '?!', color: '#f0bd2c', phrase: 'is an inaccuracy' },
  mistake: { label: 'Mistake', glyph: '?', color: '#ee8a1a', phrase: 'is a mistake' },
  miss: { label: 'Miss', glyph: '✕', color: '#ee6352', phrase: 'is a miss' },
  blunder: { label: 'Blunder', glyph: '??', color: '#d33434', phrase: 'is a blunder' },
};

/** A mate is worth more than any material; nearer mates are worth more. */
export const MATE = 10000;
export const mateScore = (moves: number) => (moves > 0 ? MATE - moves * 10 : -MATE - moves * 10);

/** Winning chances (0–100) for a centipawn score, the curve lichess uses. */
export const winChance = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

/** Winning chances a move gave away (0 for the best move). */
export const lossOf = (before: Eval, after: Eval) => Math.max(0, winChance(before.top) - winChance(-after.top));

/** Accuracy (0–100) of a set of moves from their losses: lichess's per-move curve, averaged. */
export function accuracy(losses: number[]): number | null {
  if (!losses.length) return null;
  const each = losses.map((l) => Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * l) - 3.1669)));
  return Math.round((each.reduce((a, b) => a + b, 0) / each.length) * 10) / 10;
}

/** One side's line in the game report. */
export interface SideReport {
  accuracy: number | null;
  counts: Record<Quality, number>;
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export interface MoveFacts {
  /** The position after the move is in the opening book (lib/openings.ts). */
  book?: boolean;
  /** The opponent's move just before this one was a mistake or a blunder. */
  afterError?: boolean;
  /** The move in UCI form, to compare with the engine's best. */
  uci: string;
  piece: string;
  captured?: string;
  /** The moved piece can be taken where it lands, for less than it is worth: a sacrifice. */
  hanging: boolean;
}

/**
 * Rates a move from the evaluation before it (mover to move) and after it (opponent to move).
 * Brilliant: a good sacrifice that keeps a position that is not lost. Great: the best move when every
 * other move is much worse. Book: a move that reaches a known opening position. Miss: after
 * the opponent's mistake, a move that gives most of the chance back. Otherwise by how many winning
 * chances the move gives away.
 */
export function classify(before: Eval, after: Eval, move: MoveFacts): Quality {
  if (move.book) return 'book';
  const was = winChance(before.top);
  const now = winChance(-after.top);
  const loss = Math.max(0, was - now);
  const isBest = move.uci === before.best || loss < 0.5;
  const sacrifice = move.hanging && VALUE[move.piece] >= 3 && VALUE[move.piece] > VALUE[move.captured ?? 'k'] + 1;
  if (sacrifice && loss < 2 && now >= 50 && was < 97) return 'brilliant';
  if (isBest && before.second !== null && was - winChance(before.second) >= 15 && was < 97) return 'great';
  if (isBest) return 'best';
  if (move.afterError && loss >= 10 && loss < 30) return 'miss';
  if (loss < 2) return 'excellent';
  if (loss < 5) return 'good';
  if (loss < 10) return 'inaccuracy';
  if (loss < 20) return 'mistake';
  return 'blunder';
}

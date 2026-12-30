import { Chess } from 'chess.js';

export interface Puzzle {
  id: string;
  /** Position before the opponent's move that sets the puzzle up (Lichess format). */
  fen: string;
  /** UCI moves: the opponent's set-up move, then yours, theirs, yours… */
  moves: string;
  rating: number;
}

/** Five levels from the Lichess puzzle database, built by scripts/fetch-puzzles.mjs (keep ranges in sync). */
export const LEVELS = [
  { key: 'pawn', name: 'Pawn', piece: 'wP', min: 400, max: 1000, blurb: 'Mates in one and pieces left hanging' },
  { key: 'knight', name: 'Knight', piece: 'wN', min: 1000, max: 1400, blurb: 'Forks, pins and skewers' },
  { key: 'bishop', name: 'Bishop', piece: 'wB', min: 1400, max: 1800, blurb: 'Two- and three-move combinations' },
  { key: 'rook', name: 'Rook', piece: 'wR', min: 1800, max: 2200, blurb: 'Quiet moves and deeper ideas' },
  { key: 'queen', name: 'Queen', piece: 'wQ', min: 2200, max: 3000, blurb: 'Master-level tactics' },
] as const;

export type LevelKey = (typeof LEVELS)[number]['key'];

/** Solves needed in a level to open the next one. */
export const UNLOCK_AFTER = 10;

export function unlocked(index: number, solved: string[], lists: { id: string }[][] = []): boolean {
  if (index === 0) return true;
  const done = new Set(solved);
  return (lists[index - 1] ?? []).filter((p) => done.has(p.id)).length >= UNLOCK_AFTER;
}

/** Index of the first unsolved puzzle after `current`, wrapping round; null when every one is solved. */
export function nextPuzzle(list: { id: string }[], solved: string[], current: number): number | null {
  const done = new Set(solved);
  for (let step = 1; step <= list.length; step++) {
    const i = (current + step + list.length) % list.length;
    if (!done.has(list[i].id)) return i;
  }
  return null;
}

/** The puzzle's move is right, and so is any other move that gives checkmate. */
export function checkAnswer(game: Chess, uci: string, expected: string): boolean {
  if (uci === expected || uci === expected.slice(0, 4)) return true;
  const copy = new Chess(game.fen());
  try {
    copy.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' });
  } catch {
    return false;
  }
  return copy.isCheckmate();
}

import { Chess } from 'chess.js';

/** Today's date where the player is, YYYY-MM-DD: the streak counts days by the player's own midnight. */
export const localDay = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Day streaks that earn a badge, each with its own look (see StreakBadge.tsx). */
export const TIERS = [
  { at: 10, name: 'Bronze pawn', piece: 'wP' },
  { at: 20, name: 'Silver knight', piece: 'wN' },
  { at: 40, name: 'Jade bishop', piece: 'wB' },
  { at: 60, name: 'Sapphire rook', piece: 'wR' },
  { at: 100, name: 'Amethyst queen', piece: 'wQ' },
  { at: 150, name: 'Ruby king', piece: 'wK' },
  { at: 200, name: 'Golden king', piece: 'wK' },
  { at: 500, name: 'Diamond queen', piece: 'wQ' },
  { at: 1000, name: 'Eternal king', piece: 'wK' },
] as const;

export type Tier = (typeof TIERS)[number];

/** The highest badge reached with this streak, or null below 10. */
export function tierFor(streak: number): Tier | null {
  return [...TIERS].reverse().find((t) => streak >= t.at) ?? null;
}

export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** A link that opens this position for anyone. The position lives in the link; nothing is stored. */
export const shareUrl = (origin: string, fen: string) => `${origin}/p?fen=${encodeURIComponent(fen)}`;

/** The position from a shared link if it is a legal one, else null. */
export function sharedFen(value: string | string[] | undefined | null): string | null {
  if (typeof value !== 'string' || value.length > 100) return null;
  try {
    return new Chess(value).fen();
  } catch {
    return null;
  }
}

/** One line about the day streak: how to start it, that today counts, or how many days can still be missed. */
export function streakNote(p: { current: number; best: number; playedToday: boolean; skipsLeft: number } | null): string {
  if (!p?.current) return `Finish a game or puzzle to start a streak. Best ${p?.best ?? 0}.`;
  const days = `${p.current} ${p.current === 1 ? 'day' : 'days'} in a row`;
  if (p.playedToday) return `${days}. Today counts. Best ${p.best}.`;
  return `${days}. Play today to keep it: ${p.skipsLeft} ${p.skipsLeft === 1 ? 'skip' : 'skips'} left. Best ${p.best}.`;
}

/** One challenge position and how you did on it: `wins` of `attempts` finished games, `last` played. */
export interface Challenge {
  fen: string;
  attempts: number;
  wins: number;
  last: number;
}

const START_POSITION = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';

/**
 * Challenges from history: games against the computer from any position but the start (screenshots,
 * shared links, created puzzles), grouped by position, newest first. An attempt is a finished game,
 * a win counts it solved. Totals: every attempt, every win, and positions won at least once.
 */
export function challengeStats(games: { kind: string; fen: string; result: string; at: number }[]) {
  const byFen = new Map<string, Challenge>();
  for (const g of games) {
    // The move counters (last two fields) don't change the position.
    const key = g.fen.split(' ').slice(0, 4).join(' ');
    if (g.kind !== 'computer' || key === START_POSITION) continue;
    const c = byFen.get(key) ?? { fen: g.fen, attempts: 0, wins: 0, last: 0 };
    c.attempts++;
    if (g.result === 'win') c.wins++;
    if (g.at > c.last) c.last = g.at;
    byFen.set(key, c);
  }
  const list = [...byFen.values()].sort((a, b) => b.last - a.last);
  const sum = (f: (c: Challenge) => number) => list.reduce((n, c) => n + f(c), 0);
  return { list, attempts: sum((c) => c.attempts), wins: sum((c) => c.wins), solved: sum((c) => (c.wins ? 1 : 0)) };
}

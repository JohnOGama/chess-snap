import { pool } from '../db.js';

/** Day streaks that get their own badge. */
export const MILESTONES = [10, 20, 40, 60, 100, 150, 200, 500, 1000];
/** Days you can miss in a row and keep the streak; one more and it goes back to 0. */
export const SKIPS = 3;
/** Puzzle rating before the first puzzle (Elo, like the Lichess puzzle ratings it plays against). */
export const PUZZLE_START = 800;
/** Puzzle ratings outside this are refused as untrustworthy (the browser sends them). */
const RATED = [100, 3500];

/** A puzzle's rating from the query, or null when missing or implausible. */
export function puzzleRatingFrom(value: unknown): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= RATED[0] && n <= RATED[1] ? n : null;
}

export type Result = 'win' | 'loss' | 'draw';
export const RESULTS: Result[] = ['win', 'loss', 'draw'];
/** A game ends in checkmate (a win), mate against you, or a draw; a puzzle is solved or missed. */
export type Kind = 'game' | 'puzzle';
export const KINDS: Kind[] = ['game', 'puzzle'];

/** Stats columns per kind: [attempts, successes]. */
const STATS: Record<Kind, [string, string]> = { game: ['games', 'mates'], puzzle: ['puzzles', 'solved'] };

export interface Progress {
  current: number;
  best: number;
  games: number;
  mates: number;
  puzzles: number;
  solved: number;
  /** Challenges started (each new position or restart); `mates` are the ones completed. */
  tries: number;
  playedToday: boolean;
  /** Days you can still miss before the streak resets. */
  skipsLeft: number;
  /** Elo from puzzle results; null until the first rated puzzle. */
  puzzleRating: number | null;
}

/** Today in UTC, YYYY-MM-DD. Used when the browser's own date is missing or implausible. */
export const utcDay = (now = new Date()) => now.toISOString().slice(0, 10);

/**
 * The browser's local date, so the day turns at the player's midnight. Accepted only within a day
 * of UTC today (every time zone is), otherwise UTC today.
 */
export function dayFrom(value: unknown, now = new Date()): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return utcDay(now);
  const diff = Math.abs(Date.parse(value + 'T00:00:00Z') - Date.parse(utcDay(now) + 'T00:00:00Z'));
  return diff <= 86_400_000 ? value : utcDay(now);
}

/** SQL for a streak that is still alive on day $2: last played at most SKIPS + 1 days before. */
const ALIVE = `last_day IS NOT NULL AND last_day >= $2::date - ${SKIPS + 1}`;

/** Streak (0 once it has lapsed) and overall stats, as of `day`. */
export async function getStreak(subject: string, day = utcDay()): Promise<Progress> {
  const { rows } = await pool.query<Progress>(
    `SELECT CASE WHEN ${ALIVE} THEN current ELSE 0 END AS current, best, games, mates, puzzles, solved, tries, puzzle_rating AS "puzzleRating",
       COALESCE(last_day >= $2::date, false) AS "playedToday",
       CASE WHEN ${ALIVE} THEN LEAST(${SKIPS}, GREATEST(0, ${SKIPS} - ($2::date - last_day - 1))) ELSE 0 END AS "skipsLeft"
     FROM streak WHERE subject = $1`,
    [subject, day],
  );
  return rows[0] ?? { current: 0, best: 0, games: 0, mates: 0, puzzles: 0, solved: 0, tries: 0, playedToday: false, skipsLeft: 0, puzzleRating: null };
}

/**
 * Records one finished game or puzzle on `day`. The streak counts days played, whatever the result:
 * the first finish of a day adds one, more that day add nothing, and missing more than SKIPS days
 * in a row starts it again at 1. Every call is one attempt in the stats; a win is one checkmate
 * (game) or one solve (puzzle). A puzzle with its `rating` also moves the puzzle rating (Elo: K 64 for the
 * first 10 puzzles, then 32; a draw counts as a loss, puzzles have none).
 */
export async function record(subject: string, result: Result, kind: Kind = 'game', day = utcDay(), rating: number | null = null) {
  const won = result === 'win' ? 1 : 0;
  const [tries, wins] = STATS[kind];
  // A day before the last one counted (a time-zone wobble) changes nothing.
  const next = `CASE WHEN streak.last_day >= $3::date THEN streak.current
    WHEN streak.last_day >= $3::date - ${SKIPS + 1} THEN streak.current + 1 ELSE 1 END`;
  // $4 is the puzzle's rating, null for games and untrusted values: then the rating stays as it is.
  const elo = (r: string, k: string) => `GREATEST(${RATED[0]}, round(${r} + ${k} * ($2::int - 1 / (1 + power(10, ($4::int - ${r}) / 400.0)))))::int`;
  const old = `COALESCE(streak.puzzle_rating, ${PUZZLE_START})`;
  const { rows } = await pool.query<{ current: number; best: number; before: number | null }>(
    `WITH old AS (SELECT current FROM streak WHERE subject = $1)
     INSERT INTO streak (subject, current, best, last_day, ${tries}, ${wins}, puzzle_rating)
     VALUES ($1, 1, 1, $3, 1, $2, CASE WHEN $4::int IS NULL THEN NULL ELSE ${elo(String(PUZZLE_START), '64')} END)
     ON CONFLICT (subject) DO UPDATE SET current = ${next}, best = GREATEST(streak.best, ${next}),
       last_day = GREATEST(streak.last_day, $3::date),
       ${tries} = streak.${tries} + 1, ${wins} = streak.${wins} + $2,
       puzzle_rating = CASE WHEN $4::int IS NULL THEN streak.puzzle_rating
         ELSE ${elo(old, 'CASE WHEN streak.puzzles < 10 THEN 64 ELSE 32 END')} END
     RETURNING current, best, (SELECT current FROM old) AS before`,
    [subject, won, day, kind === 'puzzle' ? rating : null],
  );
  const { current, best, before } = rows[0];
  return { current, best, milestone: current !== before && MILESTONES.includes(current) ? current : null };
}

/** One challenge started: a new position or a restart. Does not touch the day streak. */
export async function addTry(subject: string) {
  await pool.query(`INSERT INTO streak (subject, tries) VALUES ($1, 1) ON CONFLICT (subject) DO UPDATE SET tries = streak.tries + 1`, [subject]);
}

export async function solvedPuzzles(subject: string): Promise<string[]> {
  const { rows } = await pool.query<{ puzzle_id: string }>(
    `SELECT puzzle_id FROM puzzle_solved WHERE subject = $1`,
    [subject],
  );
  return rows.map((r) => r.puzzle_id);
}

export async function markSolved(subject: string, id: string) {
  await pool.query(`INSERT INTO puzzle_solved (subject, puzzle_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [subject, id]);
}

/** On sign-in: the account keeps the better streak, adds the signed-out stats, and every puzzle solved while signed out. */
export async function mergeProgress(from: string, to: string) {
  await pool.query(
    `WITH moved AS (DELETE FROM streak WHERE subject = $1 RETURNING *)
     INSERT INTO streak (subject, current, best, games, mates, puzzles, solved, tries, last_day, puzzle_rating)
     SELECT $2, current, best, games, mates, puzzles, solved, tries, last_day, puzzle_rating FROM moved
     ON CONFLICT (subject) DO UPDATE SET current = GREATEST(streak.current, EXCLUDED.current),
       best = GREATEST(streak.best, EXCLUDED.best), last_day = GREATEST(streak.last_day, EXCLUDED.last_day),
       games = streak.games + EXCLUDED.games, mates = streak.mates + EXCLUDED.mates,
       puzzles = streak.puzzles + EXCLUDED.puzzles, solved = streak.solved + EXCLUDED.solved, tries = streak.tries + EXCLUDED.tries,
       puzzle_rating = COALESCE(streak.puzzle_rating, EXCLUDED.puzzle_rating)`,
    [from, to],
  );
  await pool.query(
    `WITH moved AS (DELETE FROM puzzle_solved WHERE subject = $1 RETURNING puzzle_id)
     INSERT INTO puzzle_solved (subject, puzzle_id) SELECT $2, puzzle_id FROM moved ON CONFLICT DO NOTHING`,
    [from, to],
  );
}

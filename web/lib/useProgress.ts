'use client';

import type { Plan } from './useMe';
import { cached } from './cache';
import { localDay } from './progress';

export interface Progress {
  /** Days in a row with at least one finished game or puzzle (up to 3 days may be skipped). */
  current: number;
  best: number;
  playedToday: boolean;
  /** Days that can still be missed before the streak goes back to 0. */
  skipsLeft: number;
  /** Games finished and how many ended in your checkmate. */
  games: number;
  mates: number;
  /** Puzzles finished and how many were solved without a mistake. */
  puzzles: number;
  solved: number;
  /** Challenges started (each new position or restart); `mates` are the ones completed. */
  tries: number;
  /** Elo from puzzle results; null until the first rated puzzle. */
  puzzleRating: number | null;
}

const getJson = <T,>(url: string) => async (): Promise<T | null> => {
  const r = await fetch(url);
  return r.ok ? r.json() : null;
};

// The day is read at fetch time, so a tab left open past midnight asks about the new day.
const progressCache = cached<Progress>('streak', () => getJson<Progress>(`/api/streak?day=${localDay()}`)());
const puzzlesCache = cached<{ solved: string[] }>('puzzles', getJson<{ solved: string[] }>('/api/puzzles'));

const statsCache = cached<{ screenshots: number }>('stats', getJson<{ screenshots: number }>('/api/stats'));
/** Site totals for the home page: screenshots read by everyone. */
export const useStats = () => statsCache.use();

/** Streak and stats. */
export const useProgress = () => progressCache.use();
/** Re-reads the streak (after an online game the server counted) and returns it. */
export async function refreshProgress() {
  await progressCache.refresh();
  return progressCache.get();
}
/** Ids of puzzles you have finished. */
export const useSolved = () => puzzlesCache.use()?.solved ?? null;

/** Counts one challenge started (a new position or a restart) for the stats. */
export async function tryChallenge() {
  await fetch('/api/streak/try', { method: 'POST' }).catch(() => null);
  progressCache.refresh();
}

/**
 * Records a finished game or puzzle once (stats, and today for the day streak). Returns the milestone reached (10, 20, …) or null.
 * A failed request changes nothing on screen: the streak is display only, the API keeps the count.
 */
export async function recordResult(result: 'win' | 'loss' | 'draw', kind: 'game' | 'puzzle', rating?: number): Promise<number | null> {
  // A puzzle sends its own rating, which moves your puzzle rating.
  const r = await fetch(`/api/streak/${result}?kind=${kind}&day=${localDay()}${rating ? `&rating=${rating}` : ''}`, { method: 'POST' }).catch(() => null);
  const body = r?.ok ? await r.json() : null;
  progressCache.refresh();
  return body?.milestone ?? null;
}

export async function markSolved(id: string) {
  const current = puzzlesCache.get()?.solved ?? [];
  if (!current.includes(id)) puzzlesCache.set({ solved: [...current, id] }); // optimistic
  await fetch(`/api/puzzles/${id}/solved`, { method: 'POST' }).catch(() => null);
}

/** Counts one puzzle toward today's limit. Returns the 402 body when the limit is reached. */
export async function startPuzzle(): Promise<{ limit: number; resetsAt: string; plan?: Plan } | null> {
  const r = await fetch('/api/puzzles/start', { method: 'POST' }).catch(() => null);
  if (r?.status === 402) return r.json();
  return null;
}

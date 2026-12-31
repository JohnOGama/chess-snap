'use client';

import { cached } from './cache';

export interface Friend {
  id: string;
  name: string;
  current: number;
  best: number;
  games: number;
  mates: number;
  puzzles: number;
  solved: number;
  /** Your record against this friend in online games. */
  record: { wins: number; losses: number; draws: number };
}

export interface OpenGame {
  id: string;
  status: 'waiting' | 'active';
  /** Your side, or null when you are invited and have not joined yet. */
  you: 'w' | 'b' | null;
  opponent: string | null;
}

export interface Friends {
  code: string;
  friends: Friend[];
  games: OpenGame[];
}

const friendsCache = cached<Friends>('friends', async () => {
  const r = await fetch('/api/friends');
  return r.ok ? r.json() : null; // 401 when signed out
});

export const useFriends = () => friendsCache.use();
export const refreshFriends = () => friendsCache.refresh();

export const friendLink = (code: string) => `${location.origin}/friends/add/${code}`;

/**
 * Starts an online game and returns its id. `null` means you need to sign in first.
 * `opponent` reserves the other seat for one friend; without it anyone with the link can join.
 */
export async function newGame(opts: { side?: 'w' | 'b'; fen?: string; opponent?: string } = {}): Promise<string | null> {
  const q = new URLSearchParams({ side: opts.side ?? 'random' });
  if (opts.fen) q.set('fen', opts.fen);
  if (opts.opponent) q.set('opponent', opts.opponent);
  const r = await fetch(`/api/games?${q}`, { method: 'POST' });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.message ?? 'Could not start the game.');
  return (await r.json()).id;
}

/** Cancels a game nobody joined, or declines a challenge. The row goes at once; the list then re-reads. */
export async function deleteGame(id: string) {
  const now = friendsCache.get();
  if (now) friendsCache.set({ ...now, games: now.games.filter((g) => g.id !== id) });
  await fetch(`/api/games/${id}`, { method: 'DELETE' }).catch(() => {});
  await friendsCache.refresh();
}

/** Shares a link with the system sheet when there is one, else copies it. Returns true when copied. */
export async function shareLink(url: string, title: string): Promise<boolean> {
  if (navigator.share) {
    await navigator.share({ title, url }).catch(() => {});
    return false;
  }
  await navigator.clipboard.writeText(url);
  return true;
}

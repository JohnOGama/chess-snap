'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { clearOnSignOut } from './cache';

/**
 * Every finished game and puzzle, newest first. Kept in this browser (localStorage) so the list
 * paints at once and works signed out; signed in, it is also saved to the account (`/api/history`)
 * and merged from there, so it follows you to other devices. Sign-out forgets the local copy.
 */
export interface PlayedGame {
  /** Online game id, puzzle id + time, or a random id. Saving the same id again replaces it. */
  id: string;
  kind: 'computer' | 'friend' | 'online' | 'puzzle';
  /** Milliseconds since 1970. */
  at: number;
  /** Starting position. */
  fen: string;
  /** Moves in UCI ("e2e4", "e7e8q"). */
  moves: string[];
  /** Your side ("You play"); results are from it. */
  you: 'w' | 'b';
  result: 'win' | 'loss' | 'draw';
  /** "checkmate", "resigned", "solved"… */
  reason: string;
  /** Who or what you played: "Computer · Best", a friend's name, "Puzzle 1450". */
  against: string;
}

const KEY = 'chess-snap-history';
// ponytail: newest 300 kept (here and from the API); paging if people want more.
const MAX = 300;
const EMPTY: PlayedGame[] = [];
let games: PlayedGame[] | null = null;
const listeners = new Set<() => void>();

function store(next: PlayedGame[]) {
  games = next.slice(0, MAX);
  try {
    if (games.length) localStorage.setItem(KEY, JSON.stringify(games));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((l) => l());
}
clearOnSignOut(() => store([]));

/** Sends games to the account. Signed out the API answers 401 and they stay local only. */
function upload(list: PlayedGame[]) {
  if (!list.length) return Promise.resolve();
  return fetch('/api/history', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(list) })
    .then(() => {})
    .catch(() => {});
}

let syncing: Promise<void> | null = null;

/** One sync at a time: every view that shows history calls this on mount. */
export function syncHistory() {
  return (syncing ??= mergeRemote().finally(() => (syncing = null)));
}

/** Merges the account's games into this browser, and uploads the ones it does not have yet (games
 * played signed out, or while offline). */
async function mergeRemote() {
  const r = await fetch('/api/history').catch(() => null);
  if (!r?.ok) return;
  const remote: PlayedGame[] = (await r.json()).games;
  const known = new Set(remote.map((g) => g.id));
  const localOnly = load().filter((g) => !known.has(g.id));
  store([...localOnly, ...remote].sort((a, b) => b.at - a.at));
  await upload(localOnly);
}

function load(): PlayedGame[] {
  if (games) return games;
  if (typeof window === 'undefined') return EMPTY;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    games = Array.isArray(saved) ? saved : [];
  } catch {
    games = [];
  }
  return games;
}

export function saveGame(game: Omit<PlayedGame, 'id' | 'at'> & { id?: string }) {
  if (!game.moves.length) return;
  const entry: PlayedGame = { ...game, against: game.against.slice(0, 60), id: game.id ?? crypto.randomUUID().slice(0, 12), at: Date.now() };
  store([entry, ...load().filter((g) => g.id !== entry.id)]);
  upload([entry]);
}

export function useHistory(): PlayedGame[] {
  useEffect(() => {
    syncHistory();
  }, []);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    load,
    () => EMPTY,
  );
}

export const uciOf = (m: { from: string; to: string; promotion?: string }) => m.from + m.to + (m.promotion ?? '');

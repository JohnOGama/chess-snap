import { Chess } from 'chess.js';
import { pool } from '../db.js';
import { record } from '../progress/progress.js';
import { befriend, displayName, randomCode } from './friends.js';

export interface GameRow {
  id: string;
  white: string | null;
  black: string | null;
  invited: string | null;
  fen: string;
  moves: string;
  status: 'waiting' | 'active' | 'over';
  result: 'w' | 'b' | 'draw' | null;
  reason: string | null;
  version: number;
}

// ponytail: waiters live in this process's memory, so one API instance only; use Postgres LISTEN/NOTIFY to run several.
const waiters = new Map<string, Set<() => void>>();

function notify(id: string) {
  const set = waiters.get(id);
  waiters.delete(id);
  set?.forEach((wake) => wake());
}

/** Resolves when the game changes, or after `ms`. */
export function waitForChange(id: string, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const set = waiters.get(id) ?? new Set();
    waiters.set(id, set);
    const done = () => {
      clearTimeout(timer);
      set.delete(done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    set.add(done);
  });
}

export async function getGame(id: string): Promise<GameRow | null> {
  const { rows } = await pool.query<GameRow>(`SELECT * FROM game WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/**
 * A new game. It replaces your game still waiting for the same person (the open link when
 * `invited` is null), so there is one open link, and one challenge per friend, at a time.
 */
export async function createGame(userId: string, side: 'w' | 'b', fen: string, invited: string | null) {
  const id = randomCode(10);
  await pool.query(`DELETE FROM game WHERE status = 'waiting' AND (white = $1 OR black = $1) AND invited IS NOT DISTINCT FROM $2`, [
    userId,
    invited,
  ]);
  await pool.query(`INSERT INTO game (id, white, black, invited, fen) VALUES ($1, $2, $3, $4, $5)`, [
    id,
    side === 'w' ? userId : null,
    side === 'b' ? userId : null,
    invited,
    fen,
  ]);
  return id;
}

/** Deletes a game nobody has joined yet: its creator cancels it, or the invited friend declines. */
export async function deleteGame(game: GameRow, userId: string): Promise<'ok' | 'forbidden' | 'started'> {
  if (game.white !== userId && game.black !== userId && game.invited !== userId) return 'forbidden';
  const { rowCount } = await pool.query(`DELETE FROM game WHERE id = $1 AND status = 'waiting'`, [game.id]);
  return rowCount ? 'ok' : 'started';
}

/** Takes the free seat; the two players become friends. Returns false if someone took it first. */
export async function joinGame(game: GameRow, userId: string): Promise<boolean> {
  const seat = game.white ? 'black' : 'white';
  const { rowCount } = await pool.query(
    `UPDATE game SET ${seat} = $2, status = 'active', version = version + 1 WHERE id = $1 AND ${seat} IS NULL AND status = 'waiting'`,
    [game.id, userId],
  );
  if (!rowCount) return false;
  await befriend((game.white ?? game.black)!, userId);
  notify(game.id);
  return true;
}

/** Ends the game and counts it for both players' streak and stats. */
async function finish(game: GameRow, result: 'w' | 'b' | 'draw', reason: string, moves: string) {
  const { rowCount } = await pool.query(
    `UPDATE game SET moves = $2, status = 'over', result = $3, reason = $4, version = version + 1
     WHERE id = $1 AND version = $5`,
    [game.id, moves, result, reason, game.version],
  );
  if (!rowCount) return false;
  const outcome = (side: 'w' | 'b') => (result === 'draw' ? 'draw' : result === side ? 'win' : 'loss');
  await record(`user:${game.white}`, outcome('w'), 'game');
  await record(`user:${game.black}`, outcome('b'), 'game');
  notify(game.id);
  return true;
}

export function replay(game: Pick<GameRow, 'fen' | 'moves'>): Chess {
  const chess = new Chess(game.fen);
  for (const uci of game.moves.split(' ').filter(Boolean)) {
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  }
  return chess;
}

/** Plays `uci` for the side to move. Returns an error sentence, or null when the move was made. */
export async function makeMove(game: GameRow, userId: string, uci: string): Promise<string | null> {
  if (game.status !== 'active') return 'This game is not being played.';
  const chess = replay(game);
  const mine = chess.turn() === 'w' ? game.white : game.black;
  if (mine !== userId) return 'It is not your turn.';
  try {
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return 'That move is not legal.';
  }
  const moves = (game.moves ? `${game.moves} ` : '') + uci;
  if (chess.isGameOver()) {
    const result = chess.isCheckmate() ? (chess.turn() === 'w' ? 'b' : 'w') : 'draw';
    const reason = chess.isCheckmate() ? 'checkmate' : chess.isStalemate() ? 'stalemate' : 'draw';
    return (await finish(game, result, reason, moves)) ? null : 'The game changed. Try again.';
  }
  // version check: two quick moves from different tabs can't both land.
  const { rowCount } = await pool.query(
    `UPDATE game SET moves = $2, version = version + 1 WHERE id = $1 AND version = $3`,
    [game.id, moves, game.version],
  );
  if (!rowCount) return 'The game changed. Try again.';
  notify(game.id);
  return null;
}

export async function resign(game: GameRow, userId: string): Promise<string | null> {
  if (game.status !== 'active') return 'This game is not being played.';
  const side = game.white === userId ? 'w' : game.black === userId ? 'b' : null;
  if (!side) return 'You are not playing this game.';
  return (await finish(game, side === 'w' ? 'b' : 'w', 'resigned', game.moves)) ? null : 'The game changed. Try again.';
}

/** Games you are in or invited to that are not over: challenges and games in progress. */
export async function openGames(userId: string) {
  const { rows } = await pool.query(
    `SELECT g.id, g.status, g.white, g.black, g.invited, ${displayName('w')} AS white_name, ${displayName('b')} AS black_name
     FROM game g LEFT JOIN "user" w ON w.id = g.white LEFT JOIN "user" b ON b.id = g.black
     WHERE g.status <> 'over' AND (g.white = $1 OR g.black = $1 OR g.invited = $1)
     ORDER BY g.created_at DESC LIMIT 20`,
    [userId],
  );
  return rows.map((g) => ({
    id: g.id,
    status: g.status,
    you: g.white === userId ? 'w' : g.black === userId ? 'b' : null,
    opponent: g.white === userId ? g.black_name : g.black === userId ? g.white_name : (g.white_name ?? g.black_name),
  }));
}

/** What a player sees: the position's history, seats with names, and which side is theirs. */
export async function view(game: GameRow, userId: string) {
  const { rows } = await pool.query<{ id: string; name: string }>(`SELECT id, ${displayName('"user"')} AS name FROM "user" WHERE id = ANY($1)`, [
    [game.white, game.black].filter(Boolean),
  ]);
  const seat = (id: string | null) => rows.find((r) => r.id === id) ?? null;
  return {
    id: game.id,
    fen: game.fen,
    moves: game.moves.split(' ').filter(Boolean),
    white: seat(game.white),
    black: seat(game.black),
    status: game.status,
    result: game.result,
    reason: game.reason,
    version: game.version,
    you: game.white === userId ? 'w' : game.black === userId ? 'b' : null,
    canJoin: game.status === 'waiting' && game.white !== userId && game.black !== userId && (!game.invited || game.invited === userId),
  };
}

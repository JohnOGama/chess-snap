import { Chess } from 'chess.js';
import { pool } from '../db.js';

/** One finished game or puzzle, as the browser keeps it (`web/lib/history.ts`). */
export interface Played {
  id: string;
  kind: 'computer' | 'friend' | 'online' | 'puzzle';
  at: number;
  fen: string;
  moves: string[];
  you: 'w' | 'b';
  result: 'win' | 'loss' | 'draw';
  reason: string;
  against: string;
}

export const MAX_GAMES = 300;
const KINDS = ['computer', 'friend', 'online', 'puzzle'];
const RESULTS = ['win', 'loss', 'draw'];
const text = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max;

/** The game if every field is sane and every move is legal from `fen`; null otherwise. */
export function parsePlayed(v: any): Played | null {
  if (!v || typeof v !== 'object') return null;
  if (typeof v.id !== 'string' || !/^[A-Za-z0-9-]{1,40}$/.test(v.id)) return null;
  if (!KINDS.includes(v.kind) || !RESULTS.includes(v.result) || (v.you !== 'w' && v.you !== 'b')) return null;
  if (!Number.isSafeInteger(v.at) || v.at < 0) return null;
  if (!text(v.reason, 40) || !text(v.against, 60) || !text(v.fen, 100)) return null;
  if (!Array.isArray(v.moves) || !v.moves.length || v.moves.length > 600) return null;
  try {
    const chess = new Chess(v.fen);
    for (const m of v.moves) {
      if (typeof m !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) return null;
      chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    }
  } catch {
    return null;
  }
  const { id, kind, at, fen, moves, you, result, reason, against } = v;
  return { id, kind, at, fen, moves, you, result, reason, against };
}

/** Stores games; an id already stored for this user is left as it is. */
export async function saveGames(userId: string, games: Played[]) {
  for (const g of games) {
    await pool.query(
      `INSERT INTO played (user_id, id, kind, at, fen, moves, you, result, reason, against)
       VALUES ($1, $2, $3, to_timestamp($4 / 1000.0), $5, $6, $7, $8, $9, $10)
       ON CONFLICT (user_id, id) DO NOTHING`,
      [userId, g.id, g.kind, g.at, g.fen, g.moves.join(' '), g.you, g.result, g.reason, g.against],
    );
  }
}

/** The newest games first, at most MAX_GAMES. */
export async function listGames(userId: string): Promise<Played[]> {
  const { rows } = await pool.query(
    `SELECT id, kind, (extract(epoch FROM at) * 1000)::bigint AS at, fen, moves, you, result, reason, against
     FROM played WHERE user_id = $1 ORDER BY at DESC LIMIT ${MAX_GAMES}`,
    [userId],
  );
  return rows.map((r) => ({ ...r, at: Number(r.at), moves: r.moves.split(' ') }));
}

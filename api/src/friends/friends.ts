import { randomBytes } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { resolveSubject } from '../account/subject.js';
import { pool } from '../db.js';
import { SKIPS } from '../progress/progress.js';

/** A name to show other players: the account name, or the start of the email when there is none (magic-link sign-up). */
export const displayName = (table: string) => `COALESCE(NULLIF(${table}.name, ''), split_part(${table}.email, '@', 1))`;

/** The signed-in user, or 401: friends and online games need an account. */
export async function requireUser(req: Request, res: Response) {
  const { user } = await resolveSubject(req, res);
  if (!user) throw new UnauthorizedException('Sign in to play with friends.');
  return user;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const randomCode = (length: number) =>
  Array.from(randomBytes(length), (b) => ALPHABET[b % ALPHABET.length]).join('');

/** Your friend code (made on first use). Anyone who opens /friends/add/<code> becomes your friend. */
export async function friendCode(userId: string): Promise<string> {
  const { rows } = await pool.query<{ friend_code: string | null }>(`SELECT friend_code FROM "user" WHERE id = $1`, [userId]);
  if (rows[0]?.friend_code) return rows[0].friend_code;
  const code = randomCode(8);
  await pool.query(`UPDATE "user" SET friend_code = $2 WHERE id = $1 AND friend_code IS NULL`, [userId, code]);
  return friendCode(userId);
}

/** Friendship is stored both ways so each side lists the other. */
export async function befriend(a: string, b: string) {
  if (a === b) return;
  await pool.query(
    `INSERT INTO friendship (user_id, friend_id) VALUES ($1, $2), ($2, $1) ON CONFLICT DO NOTHING`,
    [a, b],
  );
}

export async function unfriend(a: string, b: string) {
  await pool.query(`DELETE FROM friendship WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)`, [a, b]);
}

/** Friends with their streak and stats, and your record against each, best streak first. */
export async function listFriends(userId: string) {
  const { rows } = await pool.query(
    `SELECT u.id, ${displayName('u')} AS name,
       -- A lapsed streak shows as 0 (UTC today; see SKIPS in progress.ts).
       CASE WHEN s.last_day >= CURRENT_DATE - ${SKIPS + 1} THEN s.current ELSE 0 END AS current, COALESCE(s.best, 0) AS best,
       COALESCE(s.games, 0) AS games, COALESCE(s.mates, 0) AS mates,
       COALESCE(s.puzzles, 0) AS puzzles, COALESCE(s.solved, 0) AS solved,
       (SELECT count(*)::int FROM game g WHERE g.status = 'over' AND (
          (g.white = $1 AND g.black = u.id AND g.result = 'w') OR (g.black = $1 AND g.white = u.id AND g.result = 'b'))) AS wins,
       (SELECT count(*)::int FROM game g WHERE g.status = 'over' AND (
          (g.white = $1 AND g.black = u.id AND g.result = 'b') OR (g.black = $1 AND g.white = u.id AND g.result = 'w'))) AS losses,
       (SELECT count(*)::int FROM game g WHERE g.status = 'over' AND g.result = 'draw' AND (
          (g.white = $1 AND g.black = u.id) OR (g.black = $1 AND g.white = u.id))) AS draws
     FROM friendship f JOIN "user" u ON u.id = f.friend_id
     LEFT JOIN streak s ON s.subject = 'user:' || u.id
     WHERE f.user_id = $1
     ORDER BY current DESC, best DESC, name`,
    [userId],
  );
  return rows.map(({ wins, losses, draws, ...f }) => ({ ...f, record: { wins, losses, draws } }));
}

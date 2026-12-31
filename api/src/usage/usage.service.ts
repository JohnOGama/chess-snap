import { Injectable } from '@nestjs/common';
import { pool } from '../db.js';

/** Daily caps against scripts and abuse; nobody playing normally reaches them. */
export const LIMITS = { screenshot: 30, analysis: 1, challenge: 5, puzzle: 100 } as const;
/** Daily screenshot reads when signed out, or signed in after the trial without the unlock. */
export const FREE_SCREENSHOTS = 3;
/** Daily puzzles on the same free plans. */
export const FREE_PUZZLES = 5;
export type Feature = keyof typeof LIMITS;

export interface Reservation {
  ok: boolean;
  used: number;
  limit: number;
  resetsAt: string;
}

const day = (now: Date) => now.toISOString().slice(0, 10);

/** Next 00:00 UTC after `now`. */
export function resetsAt(now: Date): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
}

@Injectable()
export class UsageService {
  /** Counts one use. Free users are refused at the limit; the check and the increment are one statement. */
  async reserve(subject: string, feature: Feature, pro: boolean, now = new Date(), limit: number = LIMITS[feature]): Promise<Reservation> {
    const { rows } = await pool.query<{ count: number }>(
      `INSERT INTO usage (subject, day, feature, count) VALUES ($1, $2, $3, 1)
       ON CONFLICT (subject, day, feature) DO UPDATE SET count = usage.count + 1
       WHERE $4::boolean OR usage.count < $5
       RETURNING count`,
      [subject, day(now), feature, pro, limit],
    );
    const used = rows[0]?.count ?? (await this.today(subject, now))[feature];
    return { ok: rows.length > 0, used, limit, resetsAt: resetsAt(now) };
  }

  /** Gives back a use that did not happen (the read failed). */
  async release(subject: string, feature: Feature, now = new Date()): Promise<void> {
    await pool.query(
      `UPDATE usage SET count = count - 1 WHERE subject = $1 AND day = $2 AND feature = $3 AND count > 0`,
      [subject, day(now), feature],
    );
  }

  async today(subject: string, now = new Date()): Promise<Record<Feature, number>> {
    const counts = Object.fromEntries(Object.keys(LIMITS).map((f) => [f, 0])) as Record<Feature, number>;
    const { rows } = await pool.query<{ feature: Feature; count: number }>(
      `SELECT feature, count FROM usage WHERE subject = $1 AND day = $2`,
      [subject, day(now)],
    );
    for (const r of rows) if (r.feature in counts) counts[r.feature] = r.count;
    return counts;
  }

  /** On sign-in: the account keeps the larger of its own and the anonymous count, so signing in never resets a limit. */
  async merge(from: string, to: string, now = new Date()): Promise<void> {
    await pool.query(
      `WITH moved AS (DELETE FROM usage WHERE subject = $1 AND day = $3 RETURNING feature, count)
       INSERT INTO usage (subject, day, feature, count) SELECT $2, $3, feature, count FROM moved
       ON CONFLICT (subject, day, feature) DO UPDATE SET count = GREATEST(usage.count, EXCLUDED.count)`,
      [from, to, day(now)],
    );
  }
}

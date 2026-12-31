import { Controller, Get } from '@nestjs/common';
import { pool } from '../db.js';

/**
 * Public totals for the home page. Screenshots read = the sum of every daily `usage` count, which already
 * holds successful reads only (a failed read is given back). Sign-in merges keep the larger count, so a
 * visitor who reads both before and after signing in on the same day is counted a little low.
 */
@Controller('stats')
export class StatsController {
  @Get()
  async stats() {
    // ponytail: sums the whole usage table on each call; keep a running total if this gets slow.
    const { rows } = await pool.query<{ n: string }>(`SELECT COALESCE(SUM(count), 0) AS n FROM usage WHERE feature = 'screenshot'`);
    return { screenshots: Number(rows[0].n) };
  }
}

import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { pool } from '../db.js';
import { displayName } from '../friends/friends.js';
import { MAX_GAMES } from '../history/history.js';
import { getStreak } from '../progress/progress.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';

/**
 * A profile anyone can open from a shared link, shown like your own: display name, join date, streak
 * and stats, when games were finished (last 65 days, for the days board) and challenge games (position,
 * result, time; the web groups them with `challengeStats()`). Never the email, moves or other games.
 */
@Controller('profile')
export class ProfileController {
  @Get(':id')
  async show(@Param('id') id: string) {
    // founder: the founding member number, only while the unlock is active.
    const { rows } = await pool.query<{ name: string; image: string | null; joined: Date; founder: number | null }>(
      `SELECT ${displayName('"user"')} AS name, image, "createdAt" AS joined,
         CASE WHEN pro_until > now() THEN founder_no END AS founder FROM "user" WHERE id = $1`,
      [id.slice(0, 64)],
    );
    if (!rows[0]) throw new NotFoundException('There is no profile at this link.');
    const [s, played, challenges] = await Promise.all([
      getStreak(`user:${id}`),
      pool.query<{ at: number }>(
        `SELECT (extract(epoch FROM at) * 1000)::bigint AS at FROM played WHERE user_id = $1 AND at > now() - interval '65 days'`,
        [id],
      ),
      pool.query(
        `SELECT fen, result, (extract(epoch FROM at) * 1000)::bigint AS at FROM played
         WHERE user_id = $1 AND kind = 'computer' AND array_to_string((string_to_array(fen, ' '))[1:4], ' ') <> $2
         ORDER BY at DESC LIMIT ${MAX_GAMES}`,
        [id, START],
      ),
    ]);
    const { tries: _tries, ...streak } = s;
    return {
      ...rows[0],
      streak,
      played: played.rows.map((r) => Number(r.at)),
      challenges: challenges.rows.map((r) => ({ ...r, at: Number(r.at) })),
    };
  }
}

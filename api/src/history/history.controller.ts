import { BadRequestException, Controller, Get, PayloadTooLargeException, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { requireUser } from '../friends/friends.js';
import { listGames, MAX_GAMES, parsePlayed, saveGames } from './history.js';

const MAX_BYTES = 512 * 1024;

/** Reads a JSON body by hand: body parsing is off for the whole app (Better Auth needs the raw body). */
async function readJson(req: Request): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new PayloadTooLargeException('Too many games at once.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new BadRequestException('Send the games as JSON.');
  }
}

@Controller('history')
export class HistoryController {
  @Get()
  async list(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const me = await requireUser(req, res);
    return { games: await listGames(me.id) };
  }

  /** A list of finished games from the browser; ids already stored are skipped. */
  @Post()
  async save(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const me = await requireUser(req, res);
    const body = await readJson(req);
    if (!Array.isArray(body) || body.length > MAX_GAMES) throw new BadRequestException('Send a list of up to 300 games.');
    const games = body.map(parsePlayed);
    if (games.some((g) => !g)) throw new BadRequestException('One of the games is not valid.');
    await saveGames(me.id, games as NonNullable<(typeof games)[number]>[]);
    return { saved: games.length };
  }
}

import {
  BadRequestException,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Chess } from 'chess.js';
import type { Request, Response } from 'express';
import { pool } from '../db.js';
import { requireUser } from './friends.js';
import { createGame, deleteGame, getGame, joinGame, makeMove, resign, view, waitForChange } from './games.js';

const START = new Chess().fen();
const WAIT_MS = 25_000;

@Controller('games')
export class GamesController {
  /** Starts a game from `fen` (default: the starting position). `opponent` reserves the other seat for one friend. */
  @Post()
  async create(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Query('side') side = 'random',
    @Query('fen') fen = START,
    @Query('opponent') opponent?: string,
  ) {
    const me = await requireUser(req, res);
    let start: string;
    try {
      start = new Chess(fen).fen();
    } catch {
      throw new BadRequestException('That position is not legal.');
    }
    if (opponent) {
      const { rowCount } = await pool.query(`SELECT 1 FROM friendship WHERE user_id = $1 AND friend_id = $2`, [me.id, opponent]);
      if (!rowCount) throw new BadRequestException('You can only challenge your friends.');
    }
    const seat = side === 'w' || side === 'b' ? side : Math.random() < 0.5 ? 'w' : 'b';
    return { id: await createGame(me.id, seat, start, opponent ?? null) };
  }

  /** The game. With `after=<version>`, waits up to 25 s for a newer version first (long polling). */
  @Get(':id')
  async get(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string, @Query('after') after?: string) {
    const me = await requireUser(req, res);
    let game = await getGame(id);
    if (!game) throw new NotFoundException('This game does not exist.');
    if (after !== undefined && game.version <= Number(after) && game.status !== 'over') {
      await waitForChange(id, WAIT_MS);
      game = (await getGame(id))!;
    }
    return view(game, me.id);
  }

  /** Cancels a game nobody has joined (its creator), or declines a challenge (the invited friend). */
  @Delete(':id')
  async remove(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string) {
    const me = await requireUser(req, res);
    const game = await getGame(id);
    if (!game) throw new NotFoundException('This game does not exist.');
    const outcome = await deleteGame(game, me.id);
    if (outcome === 'forbidden') throw new ForbiddenException('This is not your game.');
    if (outcome === 'started') throw new ConflictException('This game has started. Resign it instead.');
    return { ok: true };
  }

  @Post(':id/join')
  async join(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string) {
    const me = await requireUser(req, res);
    const game = await getGame(id);
    if (!game) throw new NotFoundException('This game does not exist.');
    if (game.white === me.id || game.black === me.id) throw new BadRequestException('This is your own game. Send the link to a friend.');
    if (game.invited && game.invited !== me.id) throw new ForbiddenException('This game is for someone else.');
    if (!(await joinGame(game, me.id))) throw new ConflictException('Someone already took this seat.');
    return { ok: true };
  }

  @Post(':id/move/:uci')
  async move(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string, @Param('uci') uci: string) {
    const me = await requireUser(req, res);
    const game = await getGame(id);
    if (!game) throw new NotFoundException('This game does not exist.');
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new BadRequestException('That move is not legal.');
    const error = await makeMove(game, me.id, uci);
    if (error) throw new BadRequestException(error);
    return { ok: true };
  }

  @Post(':id/resign')
  async resign(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string) {
    const me = await requireUser(req, res);
    const game = await getGame(id);
    if (!game) throw new NotFoundException('This game does not exist.');
    const error = await resign(game, me.id);
    if (error) throw new BadRequestException(error);
    return { ok: true };
  }
}

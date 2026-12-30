import { BadRequestException, Controller, Delete, Get, NotFoundException, Param, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { pool } from '../db.js';
import { befriend, displayName, friendCode, listFriends, requireUser, unfriend } from './friends.js';
import { openGames } from './games.js';

@Controller('friends')
export class FriendsController {
  @Get()
  async list(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const me = await requireUser(req, res);
    return { code: await friendCode(me.id), friends: await listFriends(me.id), games: await openGames(me.id) };
  }

  @Post('add/:code')
  async add(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('code') code: string) {
    const me = await requireUser(req, res);
    const { rows } = await pool.query<{ id: string; name: string }>(`SELECT id, ${displayName('"user"')} AS name FROM "user" WHERE friend_code = $1`, [
      code.toLowerCase(),
    ]);
    const friend = rows[0];
    if (!friend) throw new NotFoundException('This friend link is not valid. Ask your friend to send it again.');
    if (friend.id === me.id) throw new BadRequestException('This is your own friend link. Send it to a friend.');
    await befriend(me.id, friend.id);
    return { friend };
  }

  @Delete(':id')
  async remove(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string) {
    const me = await requireUser(req, res);
    await unfriend(me.id, id);
    return { ok: true };
  }
}

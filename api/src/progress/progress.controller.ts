import { BadRequestException, Controller, Get, HttpException, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { puzzleLimit, resolveSubject } from '../account/subject.js';
import { UsageService } from '../usage/usage.service.js';
import { addTry, dayFrom, getStreak, KINDS, markSolved, puzzleRatingFrom, record, RESULTS, solvedPuzzles, type Kind, type Result } from './progress.js';

@Controller('streak')
export class StreakController {
  @Get()
  async get(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Query('day') day?: string) {
    return getStreak((await resolveSubject(req, res)).subject, dayFrom(day));
  }

  /** Called when a challenge starts or restarts: one try in the stats. */
  @Post('try')
  async try(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await addTry((await resolveSubject(req, res)).subject);
    return {};
  }

  /** Called once after every finished game or puzzle; `day` is the browser's local date. */
  @Post(':result')
  async record(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('result') result: string,
    @Query('kind') kind = 'game',
    @Query('day') day?: string,
    @Query('rating') rating?: string,
  ) {
    if (!RESULTS.includes(result as Result)) throw new BadRequestException('Result must be win, loss or draw.');
    if (!KINDS.includes(kind as Kind)) throw new BadRequestException('Kind must be game or puzzle.');
    return record((await resolveSubject(req, res)).subject, result as Result, kind as Kind, dayFrom(day), puzzleRatingFrom(rating));
  }
}

@Controller('puzzles')
export class PuzzlesController {
  constructor(private readonly usage: UsageService) {}

  @Get()
  async list(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return { solved: await solvedPuzzles((await resolveSubject(req, res)).subject) };
  }

  /** Counts one puzzle toward the daily limit before it is shown. */
  @Post('start')
  async start(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { subject, pro, plan } = await resolveSubject(req, res);
    const r = await this.usage.reserve(subject, 'puzzle', pro, new Date(), puzzleLimit(plan));
    if (!r.ok) throw new HttpException({ code: 'limit', feature: 'puzzle', plan, limit: r.limit, used: r.used, resetsAt: r.resetsAt }, 402);
    return { used: r.used, limit: r.limit };
  }

  @Post(':id/solved')
  async solved(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Param('id') id: string) {
    if (!/^[A-Za-z0-9]{1,16}$/.test(id)) throw new BadRequestException('Unknown puzzle.');
    await markSolved((await resolveSubject(req, res)).subject, id);
    return { ok: true };
  }
}

import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { LIMITS, UsageService, resetsAt } from '../usage/usage.service.js';
import { claimSync, syncPro, testMode } from './pro.js';
import { puzzleLimit, resolveSubject, screenshotLimit } from './subject.js';

@Controller('me')
export class MeController {
  constructor(private readonly usage: UsageService) {}

  @Get()
  async me(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Query('sync') sync?: string) {
    let who = await resolveSubject(req, res);
    if (sync === '1' && who.user && claimSync(who.user.id)) {
      await syncPro(who.user.id);
      who = await resolveSubject(req, res);
    }
    return {
      user: who.user,
      pro: who.pro,
      proUntil: who.proUntil,
      proRenews: who.proRenews,
      plan: who.plan,
      founder: who.founder,
      trialUntil: who.trialUntil,
      usage: await this.usage.today(who.subject),
      limits: { ...LIMITS, screenshot: screenshotLimit(who.plan), puzzle: puzzleLimit(who.plan) },
      resetsAt: resetsAt(new Date()),
      testMode: testMode(),
    };
  }
}

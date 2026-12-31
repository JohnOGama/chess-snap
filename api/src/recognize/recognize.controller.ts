import {
  BadRequestException,
  Controller,
  HttpException,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { resolveSubject, screenshotLimit } from '../account/subject.js';
import { UsageService } from '../usage/usage.service.js';
import { RecognizeService } from './recognize.service.js';

@Controller('recognize')
export class RecognizeController {
  constructor(
    private readonly service: RecognizeService,
    private readonly usage: UsageService,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async recognize(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Send an image in the "image" field.');
    const { subject, pro, plan } = await resolveSubject(req, res);
    const now = new Date(); // release must hit the same UTC day as the reservation
    const r = await this.usage.reserve(subject, 'screenshot', pro, now, screenshotLimit(plan));
    if (!r.ok) {
      throw new HttpException({ code: 'limit', feature: 'screenshot', plan, limit: r.limit, used: r.used, resetsAt: r.resetsAt }, 402);
    }
    try {
      return await this.service.recognize(file.buffer);
    } catch (e) {
      // Only a board that was actually read counts.
      await this.usage.release(subject, 'screenshot', now);
      throw e;
    }
  }
}

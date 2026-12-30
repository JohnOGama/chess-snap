import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { toNodeHandler } from 'better-auth/node';
import { AppModule } from './app.module.js';
import { auth, setupDatabase } from './auth/auth.js';

/** Builds the API without listening, so tests can boot it on any port. */
export async function createApp(): Promise<NestExpressApplication> {
  await setupDatabase();
  // Better Auth reads raw request bodies, so Nest's body parser stays off.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false, logger: ['error', 'warn'] });
  app.getHttpAdapter().getInstance().all('/api/auth/{*any}', toNodeHandler(auth));
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000', credentials: true });
  return app;
}

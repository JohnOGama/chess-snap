// Starts a throwaway Postgres for the test run unless TEST_DATABASE_URL is set (e.g. a Neon branch).
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let pg, dir;

export async function globalSetup() {
  process.env.NODE_ENV = 'test';
  if (process.env.TEST_DATABASE_URL) return;
  dir = await mkdtemp(join(tmpdir(), 'chess-snap-pg-'));
  const port = 54000 + Math.floor(Math.random() * 1000);
  pg = new EmbeddedPostgres({ databaseDir: dir, port, user: 'postgres', password: 'test', persistent: false, onLog: () => {} });
  await pg.initialise();
  await pg.start();
  process.env.TEST_DATABASE_URL = `postgres://postgres:test@localhost:${port}/postgres`;
}

export async function globalTeardown() {
  await pg?.stop();
  if (dir) await rm(dir, { recursive: true, force: true });
}

import pg from 'pg';

const url = process.env.NODE_ENV === 'test' ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;

export const pool = new pg.Pool({ connectionString: url });
// Neon closes idle connections when it suspends; without a listener that error would crash the process.
pool.on('error', (e) => console.warn('Postgres idle client error:', e.message));

/** Our own tables. Safe to run on every boot; runs after Better Auth's schema exists. */
export async function migrate(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS usage (
      subject TEXT NOT NULL,
      day DATE NOT NULL,
      feature TEXT NOT NULL,
      count INT NOT NULL DEFAULT 0,
      PRIMARY KEY (subject, day, feature)
    );
    CREATE TABLE IF NOT EXISTS streak (
      subject TEXT PRIMARY KEY,
      current INT NOT NULL DEFAULT 0,
      best INT NOT NULL DEFAULT 0
    );
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS games INT NOT NULL DEFAULT 0;
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS mates INT NOT NULL DEFAULT 0;
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS puzzles INT NOT NULL DEFAULT 0;
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS solved INT NOT NULL DEFAULT 0;
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS last_day DATE;
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS tries INT NOT NULL DEFAULT 0;
    ALTER TABLE streak ADD COLUMN IF NOT EXISTS puzzle_rating INT;
    CREATE TABLE IF NOT EXISTS puzzle_solved (
      subject TEXT NOT NULL,
      puzzle_id TEXT NOT NULL,
      PRIMARY KEY (subject, puzzle_id)
    );
    CREATE TABLE IF NOT EXISTS friendship (
      user_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, friend_id)
    );
    CREATE TABLE IF NOT EXISTS game (
      id TEXT PRIMARY KEY,
      white TEXT,
      black TEXT,
      invited TEXT,
      fen TEXT NOT NULL,
      moves TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'waiting',
      result TEXT,
      reason TEXT,
      version INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS game_white ON game (white);
    CREATE INDEX IF NOT EXISTS game_black ON game (black);
    CREATE TABLE IF NOT EXISTS played (
      user_id TEXT NOT NULL,
      id TEXT NOT NULL,
      kind TEXT NOT NULL,
      at TIMESTAMPTZ NOT NULL,
      fen TEXT NOT NULL,
      moves TEXT NOT NULL,
      you TEXT NOT NULL,
      result TEXT NOT NULL,
      reason TEXT NOT NULL,
      against TEXT NOT NULL,
      PRIMARY KEY (user_id, id)
    );
    CREATE INDEX IF NOT EXISTS played_user_at ON played (user_id, at DESC);
    ALTER TABLE IF EXISTS "user" ADD COLUMN IF NOT EXISTS friend_code TEXT UNIQUE;
    ALTER TABLE IF EXISTS "user" ADD COLUMN IF NOT EXISTS pro_until TIMESTAMPTZ;
    ALTER TABLE IF EXISTS "user" ADD COLUMN IF NOT EXISTS pro_renews BOOLEAN NOT NULL DEFAULT false;
    CREATE SEQUENCE IF NOT EXISTS founder_seq;
    ALTER TABLE IF EXISTS "user" ADD COLUMN IF NOT EXISTS founder_no INT UNIQUE;
  `);
}

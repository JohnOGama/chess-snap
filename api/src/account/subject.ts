import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { auth } from '../auth/auth.js';
import { pool } from '../db.js';
import { mergeProgress } from '../progress/progress.js';
import { UsageService } from '../usage/usage.service.js';

const COOKIE = 'cs_anon';
const usage = new UsageService();

function secret(): string {
  const s = process.env.ANON_COOKIE_SECRET;
  if (!s) throw new Error('ANON_COOKIE_SECRET is not set (see api/.env.example)');
  return s;
}

const sign = (id: string) => createHmac('sha256', secret()).update(id).digest('base64url');

/** The anonymous id from a correctly signed cookie, else null. */
function readAnon(req: Request): string | null {
  const raw = req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [id, sig] = raw?.split('.') ?? [];
  if (!id || !sig) return null;
  const want = Buffer.from(sign(id));
  const got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want) ? id : null;
}

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export interface Subject {
  subject: string;
  /** `joined` is when the account was made (ISO); `image` the Google picture, if any. */
  user: { id: string; email: string; name: string; image: string | null; joined: string } | null;
  pro: boolean;
  proUntil: string | null;
  proRenews: boolean;
}

/** Who is asking: the signed-in user, or an anonymous visitor identified by a signed cookie. */
export async function resolveSubject(req: Request, res: Response): Promise<Subject> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  const anon = readAnon(req);

  if (session) {
    const { id, email, name, image, createdAt } = session.user;
    if (anon) {
      await usage.merge(`anon:${anon}`, `user:${id}`);
      await mergeProgress(`anon:${anon}`, `user:${id}`);
      res.clearCookie(COOKIE, cookieOptions);
    }
    const { rows } = await pool.query<{ pro_until: Date | null; pro_renews: boolean }>(
      `SELECT pro_until, pro_renews FROM "user" WHERE id = $1`,
      [id],
    );
    const until = rows[0]?.pro_until ?? null;
    return {
      subject: `user:${id}`,
      user: { id, email, name, image: image ?? null, joined: new Date(createdAt).toISOString() },
      pro: !!until && until > new Date(),
      proUntil: until?.toISOString() ?? null,
      proRenews: rows[0]?.pro_renews ?? false,
    };
  }

  let id = anon;
  if (!id) {
    id = randomUUID();
    res.cookie(COOKIE, `${id}.${sign(id)}`, { ...cookieOptions, maxAge: 400 * 24 * 60 * 60 * 1000 });
  }
  return { subject: `anon:${id}`, user: null, pro: false, proUntil: null, proRenews: false };
}

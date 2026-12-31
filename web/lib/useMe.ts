'use client';

import { cached } from './cache';

export type Feature = 'screenshot' | 'analysis' | 'challenge' | 'puzzle';
/** anon: signed out; trial: an account's first 14 days; free: trial over, not unlocked; pro: unlocked. */
export type Plan = 'anon' | 'trial' | 'free' | 'pro';

/** Trial and unlocked get everything (profile, no daily limits); signed out and after the trial get the free amounts. */
export const fullPlan = (plan?: Plan) => plan === 'trial' || plan === 'pro';

/** Whole days left until an ISO time, rounded up, at least 1. */
export const daysLeft = (until: string) => Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 86_400_000));

export interface Me {
  /** `joined` is when the account was made (ISO); `image` the Google picture, if any. */
  user: { id: string; email: string; name: string; image: string | null; joined: string } | null;
  pro: boolean;
  proUntil: string | null;
  proRenews: boolean;
  plan: Plan;
  /** Founding member number, only while unlocked. */
  founder: number | null;
  /** When the free trial ends (ISO); null signed out. */
  trialUntil: string | null;
  usage: Record<Feature, number>;
  limits: Record<Feature, number>;
  resetsAt: string;
  /** Polar runs in sandbox: checkout takes test cards. */
  testMode: boolean;
}

async function fetchMe(sync = false): Promise<Me | null> {
  const r = await fetch(sync ? '/api/me?sync=1' : '/api/me');
  return r.ok ? r.json() : null;
}

const meCache = cached<Me>('me', () => fetchMe());

/** Re-reads /api/me; `sync` also re-reads Pro from Polar (after checkout). */
export async function refreshMe(sync = false) {
  if (!sync) return meCache.refresh();
  const next = await fetchMe(true).catch(() => null);
  if (next) meCache.set(next);
}

/** Who is signed in, whether they have Pro, and today's usage. */
export function useMe() {
  return { me: meCache.use(), refresh: refreshMe };
}

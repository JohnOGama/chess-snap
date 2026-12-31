import { createPolarCore } from '@polar-sh/sdk/2026-10';
import { getStateExternalCustomers } from '@polar-sh/sdk/2026-10/services/customers';
import { pool } from '../db.js';

export const polarClient = process.env.POLAR_ACCESS_TOKEN
  ? createPolarCore({
      accessToken: process.env.POLAR_ACCESS_TOKEN,
      environment: process.env.POLAR_SERVER === 'production' ? 'production' : 'sandbox',
    })
  : null;

/** Polar is set up but not live: checkout takes test cards, so the web shows its test-mode banner. */
export const testMode = (env: NodeJS.ProcessEnv = process.env) => !!env.POLAR_ACCESS_TOKEN && env.POLAR_SERVER !== 'production';

/**
 * Stores when Pro ends. Normally only moves forward, so a late or repeated webhook never shortens Pro.
 * `revoke` stores the value as given (Polar's current state is the truth, e.g. a refund).
 */
export async function setProUntil(userId: string, until: Date | null, revoke = false): Promise<void> {
  await pool.query(
    revoke
      ? `UPDATE "user" SET pro_until = $2 WHERE id = $1`
      : `UPDATE "user" SET pro_until = GREATEST(pro_until, $2) WHERE id = $1`,
    [userId, until],
  );
}

/** Latest period end of the active subscriptions in a Polar customer state, or null. */
export function untilFromState(state: { active_subscriptions: { current_period_end: string | Date }[] }): Date | null {
  const ends = state.active_subscriptions.map((s) => new Date(s.current_period_end).getTime());
  return ends.length ? new Date(Math.max(...ends)) : null;
}

/** True if some active subscription will renew (not set to cancel at period end). */
export function renewsFromState(state: { active_subscriptions: { cancel_at_period_end: boolean }[] }): boolean {
  return state.active_subscriptions.some((s) => !s.cancel_at_period_end);
}

// ponytail: in-memory, per process; move to the database if the API runs on several instances.
const lastSync = new Map<string, number>();

/** Lets a user-triggered sync through at most once per 30 s, so ?sync=1 cannot burn Polar's rate limit. */
export function claimSync(userId: string, now = Date.now()): boolean {
  const last = lastSync.get(userId);
  if (last !== undefined && now - last < 30_000) return false;
  lastSync.set(userId, now);
  return true;
}

/** Reads the user's subscriptions straight from Polar (used right after checkout, before the webhook lands). */
export async function syncPro(userId: string, client = polarClient): Promise<void> {
  if (!client) return;
  try {
    const state = await getStateExternalCustomers(client)(userId);
    await setProUntil(userId, untilFromState(state), true);
    await pool.query(`UPDATE "user" SET pro_renews = $2 WHERE id = $1`, [userId, renewsFromState(state)]);
  } catch (e) {
    if ((e as { statusCode?: number }).statusCode === 404) return setProUntil(userId, null, true);
    // Polar unreachable: keep what we have; the webhook or the next sync catches up.
    console.warn(`Polar sync failed for ${userId}, keeping stored Pro:`, (e as Error).message);
  }
}

/**
 * Webhook handler. Payloads can arrive late, twice, or out of order, so ignore their contents
 * and read the customer's current state from Polar instead.
 */
export async function onStateChanged({ data }: { data: { external_id?: string | null } }): Promise<void> {
  if (data.external_id) await syncPro(data.external_id);
}

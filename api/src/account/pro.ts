import { createPolarCore } from '@polar-sh/sdk/2026-10';
import { getStateExternalCustomers } from '@polar-sh/sdk/2026-10/services/customers';
import { listOrders } from '@polar-sh/sdk/2026-10/services/orders';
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
  // The first unlock takes the next founding number; it is never given again or taken back (a refund only hides it).
  const founder = `founder_no = CASE WHEN $2::timestamptz >= $3::timestamptz THEN COALESCE(founder_no, nextval('founder_seq')) ELSE founder_no END`;
  await pool.query(
    revoke
      ? `UPDATE "user" SET pro_until = $2, ${founder} WHERE id = $1`
      : `UPDATE "user" SET pro_until = GREATEST(pro_until, $2), ${founder} WHERE id = $1`,
    [userId, until, LIFETIME],
  );
}

/** Days of full screenshot reading a new account gets, counted from when it was made. */
export const TRIAL_DAYS = 14;
/** pro_until for the one-time unlock: it never ends. */
export const LIFETIME = new Date('9999-12-31T00:00:00.000Z');

/** A paid one-time unlock order means Pro for good; otherwise the subscriptions decide (kept for any old monthly ones). */
export function proUntil(
  state: { active_subscriptions: { current_period_end: string | Date }[] },
  paid: { items: unknown[] },
): Date | null {
  return paid.items.length ? LIFETIME : untilFromState(state);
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
    const product = process.env.POLAR_PRODUCT_LIFETIME_ID;
    // A refunded order leaves 'paid', so a refund takes the unlock back on the next sync.
    const paid = product
      ? await listOrders(client)({ external_customer_id: userId, product_id: product, status: 'paid', limit: 1 })
      : { items: [] };
    await setProUntil(userId, proUntil(state, paid), true);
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

/** order.paid / order.refunded: a one-time unlock may not change the customer state, so sync on orders too. */
export async function onOrderChanged({ data }: { data: { customer?: { external_id?: string | null } | null } }): Promise<void> {
  if (data.customer?.external_id) await syncPro(data.customer.external_id);
}

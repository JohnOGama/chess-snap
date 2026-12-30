import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import './helpers.mjs';

process.env.WEB_ORIGIN = 'https://chess.example';
const { pool } = await import('../dist/db.js');
const { setupDatabase, successUrl } = await import('../dist/auth/auth.js');
const pro = await import('../dist/account/pro.js');
await setupDatabase();
after(() => pool.end());

async function userWithPro(until) {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", pro_until) VALUES ($1, 'T', $2, true, now(), now(), $3)`,
    [id, `${id}@example.com`, until],
  );
  const read = async () => (await pool.query(`SELECT pro_until FROM "user" WHERE id = $1`, [id])).rows[0].pro_until;
  return { id, read };
}

test('checkout returns to the site, not the API host', () => {
  assert.equal(successUrl, 'https://chess.example/account?checkout=success');
});

test('a stale customer.state_changed payload does not take Pro away', async () => {
  const u = await userWithPro(new Date('2027-02-01T00:00:00Z'));
  await pro.onStateChanged({ data: { external_id: u.id, active_subscriptions: [] } });
  assert.equal((await u.read()).toISOString(), '2027-02-01T00:00:00.000Z');
});

test('Polar being down keeps the stored Pro and does not throw', async () => {
  const u = await userWithPro(new Date('2027-02-01T00:00:00Z'));
  const broken = { _options: {}, request: () => { throw new Error('ECONNRESET'); } };
  await pro.syncPro(u.id, broken);
  assert.equal((await u.read()).toISOString(), '2027-02-01T00:00:00.000Z');
});

test('an idle-connection error from the pool does not crash the process', () => {
  assert.doesNotThrow(() => pool.emit('error', new Error('Connection terminated unexpectedly')));
});

test('renewal status: renews only if an active subscription is not set to cancel', () => {
  const sub = (cancel) => ({ current_period_end: '2027-02-01T00:00:00Z', cancel_at_period_end: cancel });
  assert.equal(pro.renewsFromState({ active_subscriptions: [] }), false);
  assert.equal(pro.renewsFromState({ active_subscriptions: [sub(true)] }), false);
  assert.equal(pro.renewsFromState({ active_subscriptions: [sub(true), sub(false)] }), true);
});

test('user table has pro_renews', async () => {
  const r = await pool.query(`SELECT 1 FROM information_schema.columns WHERE table_name = 'user' AND column_name = 'pro_renews'`);
  assert.equal(r.rowCount, 1);
});

test('?sync=1 reaches Polar at most once per 30 s per user', () => {
  const id = randomUUID();
  assert.equal(pro.claimSync(id, 1_000), true);
  assert.equal(pro.claimSync(id, 20_000), false);
  assert.equal(pro.claimSync(id, 31_001), true);
  assert.equal(pro.claimSync(randomUUID(), 20_000), true);
});

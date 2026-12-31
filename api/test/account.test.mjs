import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { boot } from './helpers.mjs';

const { pool } = await import('../dist/db.js');
const { setProUntil, testMode } = await import('../dist/account/pro.js');

let api;
before(async () => (api = await boot()));
after(() => api.close());

test('GET /api/auth/ok answers', async () => {
  assert.equal((await api.get('/api/auth/ok')).status, 200);
});

test('first /api/me sets a signed cs_anon cookie and reports free usage', async () => {
  const r = await api.get('/api/me');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /cs_anon=[\w-]+\.[\w-]+;.*HttpOnly/i);
  const body = await r.json();
  assert.equal(body.user, null);
  assert.equal(body.pro, false);
  assert.deepEqual(body.limits, { screenshot: 3, analysis: 1, challenge: 5, puzzle: 5 }); // signed out: the free daily amounts
  assert.deepEqual(body.usage, { screenshot: 0, analysis: 0, challenge: 0, puzzle: 0 });
  assert.match(body.resetsAt, /T00:00:00\.000Z$/);
});

test('/api/me says test mode only while Polar is set up in sandbox', async () => {
  // Tests have no Polar token: no checkout, so no test card to show.
  assert.equal((await (await api.get('/api/me')).json()).testMode, false);
  assert.equal(testMode({ POLAR_ACCESS_TOKEN: 't' }), true);
  assert.equal(testMode({ POLAR_ACCESS_TOKEN: 't', POLAR_SERVER: 'production' }), false);
  assert.equal(testMode({}), false);
});

test('a valid cs_anon is kept', async () => {
  const cookie = (await api.get('/api/me')).headers.get('set-cookie').split(';')[0];
  const r = await api.get('/api/me', { cookie });
  assert.equal(r.headers.get('set-cookie'), null);
});

test('a tampered cs_anon is replaced, not trusted', async () => {
  const good = (await api.get('/api/me')).headers.get('set-cookie').split(';')[0];
  const [id] = good.slice('cs_anon='.length).split('.');
  for (const cookie of ['cs_anon=someone-else.badsig', `cs_anon=${id}.badsig`]) {
    const set = (await api.get('/api/me', { cookie })).headers.get('set-cookie');
    assert.match(set, /cs_anon=/);
    assert.doesNotMatch(set, /someone-else/);
    assert.ok(!set.includes(id));
  }
});

test('setProUntil never moves backwards unless revoked', async () => {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ($1, 'T', $2, true, now(), now())`,
    [id, `${id}@example.com`],
  );
  const until = async () => (await pool.query(`SELECT pro_until FROM "user" WHERE id = $1`, [id])).rows[0].pro_until;
  await setProUntil(id, new Date('2027-02-01T00:00:00Z'));
  await setProUntil(id, new Date('2027-01-01T00:00:00Z'));
  assert.equal((await until()).toISOString(), '2027-02-01T00:00:00.000Z');
  await setProUntil(id, null, true);
  assert.equal(await until(), null);
});

test('signing in by email link carries anonymous usage over to the account', async () => {
  const { UsageService } = await import('../dist/usage/usage.service.js');
  const anonCookie = (await api.get('/api/me')).headers.get('set-cookie').split(';')[0];
  const anonId = anonCookie.slice('cs_anon='.length).split('.')[0];
  const usage = new UsageService();
  await usage.reserve(`anon:${anonId}`, 'screenshot', false);
  await usage.reserve(`anon:${anonId}`, 'screenshot', false);

  const email = `${randomUUID()}@example.com`;
  const link = await api.magicLink(email);
  const verify = await fetch(api.base + new URL(link).pathname + new URL(link).search, { redirect: 'manual' });
  const session = verify.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  assert.match(session, /session_token=/);

  const r = await api.get('/api/me', { cookie: `${session}; ${anonCookie}` });
  const body = await r.json();
  assert.equal(body.user.email, email);
  assert.ok(Math.abs(Date.parse(body.user.joined) - Date.now()) < 60_000, 'joined is when the account was made');
  assert.equal(body.user.image, null);
  assert.equal(body.usage.screenshot, 2);
  assert.match(r.headers.get('set-cookie'), /cs_anon=;/);
  assert.equal((await usage.today(`anon:${anonId}`)).screenshot, 0);
});

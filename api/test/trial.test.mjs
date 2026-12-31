import 'reflect-metadata';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { boot, visitor } from './helpers.mjs';
import { FREE_PUZZLES, FREE_SCREENSHOTS, LIMITS, UsageService } from '../dist/usage/usage.service.js';
import { LIFETIME, TRIAL_DAYS, proUntil } from '../dist/account/pro.js';

const { pool } = await import('../dist/db.js');
const sample = await readFile(new URL('./sample.png', import.meta.url));
const usage = new UsageService();
const DAY = 86_400_000;

let api;
before(async () => (api = await boot()));
after(() => api.close());

/** Uses up `n` of today's reads for this subject without reading boards. */
const fill = async (subject, n) => { for (let i = 0; i < n; i++) await usage.reserve(subject, 'screenshot', false); };

test('signed out, the read after the free daily reads asks to sign in', async () => {
  const v = visitor(api);
  await v.json('GET', '/api/me');
  const me = await v.json('GET', '/api/me');
  assert.equal(me.limits.screenshot, FREE_SCREENSHOTS);
  assert.equal(me.plan, 'anon');
  for (let i = 0; i < FREE_SCREENSHOTS; i++) assert.equal((await v.upload(sample)).status, 201);
  const r = await v.upload(sample);
  assert.equal(r.status, 402);
  const body = await r.json();
  assert.deepEqual([body.code, body.plan, body.limit], ['limit', 'anon', FREE_SCREENSHOTS]);
});

test('a new account is on a 14-day trial with the full daily reads', async () => {
  const v = visitor(api);
  const user = await v.signIn(`trial-${Date.now()}@example.com`);
  const me = await v.json('GET', '/api/me');
  assert.equal(me.plan, 'trial');
  assert.equal(new Date(me.trialUntil).getTime() - new Date(user.joined).getTime(), TRIAL_DAYS * DAY);
  assert.equal(me.limits.screenshot, LIMITS.screenshot);
  await fill(`user:${user.id}`, FREE_SCREENSHOTS);
  assert.equal((await v.upload(sample)).status, 201);
});

test('after the trial an unpaid account gets the free daily reads, then 402 asks to unlock', async () => {
  const v = visitor(api);
  const user = await v.signIn(`expired-${Date.now()}@example.com`);
  await pool.query(`UPDATE "user" SET "createdAt" = now() - interval '15 days' WHERE id = $1`, [user.id]);
  const me = await v.json('GET', '/api/me');
  assert.equal(me.plan, 'free');
  assert.equal(me.limits.screenshot, FREE_SCREENSHOTS);
  await fill(`user:${user.id}`, FREE_SCREENSHOTS);
  const r = await v.upload(sample);
  assert.equal(r.status, 402);
  assert.equal((await r.json()).plan, 'free');
});

test('an unlocked account is never refused', async () => {
  const v = visitor(api);
  const user = await v.signIn(`paid-${Date.now()}@example.com`);
  await pool.query(`UPDATE "user" SET "createdAt" = now() - interval '30 days', pro_until = $2 WHERE id = $1`, [user.id, LIFETIME]);
  assert.equal((await v.json('GET', '/api/me')).plan, 'pro');
  await fill(`user:${user.id}`, LIMITS.screenshot);
  assert.equal((await v.upload(sample)).status, 201);
});

test('signed out, puzzles stop after the free daily ones', async () => {
  const v = visitor(api);
  assert.equal((await v.json('GET', '/api/me')).limits.puzzle, FREE_PUZZLES);
  for (let i = 0; i < FREE_PUZZLES; i++) assert.equal((await v.call('POST', '/api/puzzles/start')).status, 201);
  const r = await v.call('POST', '/api/puzzles/start');
  assert.equal(r.status, 402);
  const body = await r.json();
  assert.deepEqual([body.feature, body.plan, body.limit], ['puzzle', 'anon', FREE_PUZZLES]);
});

test('the trial has the full daily puzzles; after it, the free ones', async () => {
  const v = visitor(api);
  const user = await v.signIn(`puzzles-${Date.now()}@example.com`);
  assert.equal((await v.json('GET', '/api/me')).limits.puzzle, LIMITS.puzzle);
  await pool.query(`UPDATE "user" SET "createdAt" = now() - interval '15 days' WHERE id = $1`, [user.id]);
  assert.equal((await v.json('GET', '/api/me')).limits.puzzle, FREE_PUZZLES);
  for (let i = 0; i < FREE_PUZZLES; i++) await usage.reserve(`user:${user.id}`, 'puzzle', false);
  const r = await v.call('POST', '/api/puzzles/start');
  assert.equal(r.status, 402);
  assert.equal((await r.json()).plan, 'free');
});

test('a paid one-time order unlocks for good; none falls back to subscriptions', () => {
  const none = { active_subscriptions: [] };
  assert.equal(proUntil(none, { items: [{ status: 'paid' }] }), LIFETIME);
  assert.equal(proUntil(none, { items: [] }), null);
  const sub = { active_subscriptions: [{ current_period_end: '2027-02-01T00:00:00Z' }] };
  assert.equal(proUntil(sub, { items: [] }).toISOString(), '2027-02-01T00:00:00.000Z');
});

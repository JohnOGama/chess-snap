import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { migrate, pool } from '../dist/db.js';
import { LIMITS, UsageService, resetsAt } from '../dist/usage/usage.service.js';

const usage = new UsageService();
const N = LIMITS.screenshot;
const subject = () => `anon:${randomUUID()}`;

before(() => migrate());
after(() => pool.end());

test('allows the daily cap of screenshots then refuses', async () => {
  const s = subject();
  for (let i = 1; i <= N; i++) assert.equal((await usage.reserve(s, 'screenshot', false)).ok, true);
  const r = await usage.reserve(s, 'screenshot', false);
  assert.equal(r.ok, false);
  assert.equal(r.used, N);
  assert.equal(r.limit, N);
});

test('release gives a read back', async () => {
  const s = subject();
  for (let i = 0; i < N; i++) await usage.reserve(s, 'screenshot', false);
  await usage.release(s, 'screenshot');
  assert.equal((await usage.reserve(s, 'screenshot', false)).ok, true);
});

test('release never goes below zero', async () => {
  const s = subject();
  await usage.release(s, 'screenshot');
  assert.equal((await usage.today(s)).screenshot, 0);
});

test('two reserves one short of the cap: exactly one wins', async () => {
  const s = subject();
  for (let i = 0; i < N - 1; i++) await usage.reserve(s, 'screenshot', false);
  const results = await Promise.all([usage.reserve(s, 'screenshot', false), usage.reserve(s, 'screenshot', false)]);
  assert.deepEqual(results.map((r) => r.ok).sort(), [false, true]);
  assert.equal((await usage.today(s)).screenshot, N);
});

test('pro is never refused', async () => {
  const s = subject();
  for (let i = 0; i < N + 2; i++) assert.equal((await usage.reserve(s, 'screenshot', true)).ok, true);
  assert.equal((await usage.today(s)).screenshot, N + 2);
});

test('new UTC day starts at 0', async () => {
  const s = subject();
  const day1 = new Date('2026-12-30T23:59:00Z');
  const day2 = new Date('2026-12-31T00:01:00Z');
  for (let i = 0; i < N; i++) await usage.reserve(s, 'screenshot', false, day1);
  const r = await usage.reserve(s, 'screenshot', false, day2);
  assert.equal(r.ok, true);
  assert.equal(r.used, 1);
  assert.equal(resetsAt(day1), '2026-12-31T00:00:00.000Z');
  assert.equal(r.resetsAt, '2027-01-01T00:00:00.000Z');
});

test('merge keeps the larger count and clears the anon row', async () => {
  const anon = subject();
  const user = `user:${randomUUID()}`;
  await usage.reserve(anon, 'screenshot', false);
  await usage.reserve(anon, 'screenshot', false);
  await usage.reserve(user, 'screenshot', false);
  await usage.merge(anon, user);
  assert.equal((await usage.today(user)).screenshot, 2);
  assert.equal((await usage.today(anon)).screenshot, 0);
});

import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { boot, visitor } from './helpers.mjs';
import { LIFETIME, setProUntil } from '../dist/account/pro.js';
import { PUZZLE_START } from '../dist/progress/progress.js';

const { pool } = await import('../dist/db.js');
let api;
before(async () => (api = await boot()));
after(() => api.close());

const founder = async (id) => (await pool.query(`SELECT founder_no FROM "user" WHERE id = $1`, [id])).rows[0].founder_no;

test('each first unlock gets the next founding number, kept for good', async () => {
  const a = await visitor(api).signIn(`fa-${Date.now()}@example.com`);
  const b = await visitor(api).signIn(`fb-${Date.now()}@example.com`);
  await setProUntil(a.id, new Date('2027-02-01T00:00:00Z')); // a subscription is not the unlock
  assert.equal(await founder(a.id), null);
  await setProUntil(a.id, LIFETIME, true);
  await setProUntil(b.id, LIFETIME, true);
  const na = await founder(a.id);
  await setProUntil(a.id, LIFETIME, true); // a repeated webhook
  assert.equal(await founder(a.id), na);
  assert.ok((await founder(b.id)) > na);
});

test('the founding number shows on /api/me and the public profile only while unlocked', async () => {
  const v = visitor(api);
  const u = await v.signIn(`fc-${Date.now()}@example.com`);
  await setProUntil(u.id, LIFETIME, true);
  const n = await founder(u.id);
  assert.equal((await v.json('GET', '/api/me')).founder, n);
  assert.equal((await (await api.get(`/api/profile/${u.id}`)).json()).founder, n);
  await setProUntil(u.id, null, true); // refunded
  assert.equal((await v.json('GET', '/api/me')).founder, null);
  assert.equal((await (await api.get(`/api/profile/${u.id}`)).json()).founder, null);
});

test('puzzle rating: unrated until the first puzzle, then moves with each result', async () => {
  const win = visitor(api);
  assert.equal((await win.json('GET', '/api/streak')).puzzleRating, null);
  await win.call('POST', `/api/streak/win?kind=puzzle&rating=${PUZZLE_START}`);
  assert.equal((await win.json('GET', '/api/streak')).puzzleRating, PUZZLE_START + 32);
  const lose = visitor(api);
  await lose.call('POST', `/api/streak/loss?kind=puzzle&rating=${PUZZLE_START}`);
  assert.equal((await lose.json('GET', '/api/streak')).puzzleRating, PUZZLE_START - 32);
});

test('puzzle rating ignores games and puzzle ratings it cannot trust', async () => {
  const v = visitor(api);
  await v.call('POST', '/api/streak/win?kind=game&rating=900');
  await v.call('POST', '/api/streak/win?kind=puzzle&rating=abc');
  await v.call('POST', '/api/streak/win?kind=puzzle&rating=99999');
  const s = await v.json('GET', '/api/streak');
  assert.equal(s.puzzleRating, null);
  assert.equal(s.puzzles, 2); // still counted in the stats
});

test('the public profile shows the puzzle rating', async () => {
  const v = visitor(api);
  const u = await v.signIn(`pr-${Date.now()}@example.com`);
  await v.call('POST', `/api/streak/win?kind=puzzle&rating=${PUZZLE_START}`);
  assert.equal((await (await api.get(`/api/profile/${u.id}`)).json()).streak.puzzleRating, PUZZLE_START + 32);
});

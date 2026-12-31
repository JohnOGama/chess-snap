import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { boot, visitor as makeVisitor } from './helpers.mjs';
import { FREE_PUZZLES } from '../dist/usage/usage.service.js';

let api;
before(async () => (api = await boot()));
after(() => api.close());

const visitor = () => makeVisitor(api);

const progress = () => import('../dist/progress/progress.js');
let n = 0;
const someone = () => `test:${Date.now()}-${n++}`;
/** The date `days` after 2026-03-01, as YYYY-MM-DD. */
const day = (days) => new Date(Date.UTC(2026, 2, 1 + days)).toISOString().slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);

test('playing anything on a day counts that day once', async () => {
  const { record } = await progress();
  const who = someone();
  assert.equal((await record(who, 'win', 'game', day(0))).current, 1);
  assert.equal((await record(who, 'loss', 'puzzle', day(0))).current, 1);
  assert.equal((await record(who, 'draw', 'game', day(0))).current, 1);
});

test('each new day adds one, win or lose', async () => {
  const { record } = await progress();
  const who = someone();
  await record(who, 'loss', 'game', day(0));
  await record(who, 'loss', 'puzzle', day(1));
  assert.deepEqual(await record(who, 'draw', 'game', day(2)), { current: 3, best: 3, milestone: null });
});

test('up to 3 missed days keep the streak; a 4th resets it', async () => {
  const { record, getStreak } = await progress();
  const who = someone();
  await record(who, 'win', 'game', day(0));
  assert.equal((await record(who, 'win', 'game', day(4))).current, 2); // missed days 1, 2, 3
  const s = await getStreak(who, day(8)); // missed 5, 6, 7: still alive, no skips left
  assert.deepEqual([s.current, s.skipsLeft, s.playedToday], [2, 0, false]);
  assert.equal((await getStreak(who, day(9))).current, 0); // 4 missed days
  assert.deepEqual(await record(who, 'win', 'game', day(9)), { current: 1, best: 2, milestone: null });
});

test('skips left refill when you play, and playing today shows', async () => {
  const { record, getStreak } = await progress();
  const who = someone();
  await record(who, 'win', 'game', day(0));
  assert.deepEqual(
    [(await getStreak(who, day(0))).playedToday, (await getStreak(who, day(0))).skipsLeft, (await getStreak(who, day(2))).skipsLeft],
    [true, 3, 2],
  );
});

test('the 10th day reports the milestone once', async () => {
  const { record } = await progress();
  const who = someone();
  let last;
  for (let i = 0; i < 10; i++) last = await record(who, 'loss', 'game', day(i));
  assert.deepEqual(last, { current: 10, best: 10, milestone: 10 });
  assert.equal((await record(who, 'win', 'game', day(9))).milestone, null);
});

test('the browser sends its own date; one too far from today is ignored', async () => {
  const v = visitor();
  assert.deepEqual(await v.json('GET', `/api/streak?day=${today()}`), {
    current: 0, best: 0, games: 0, mates: 0, puzzles: 0, solved: 0, tries: 0, playedToday: false, skipsLeft: 0, puzzleRating: null,
  });
  assert.equal((await v.json('POST', '/api/streak/loss?day=2001-01-01')).current, 1);
  const s = await v.json('GET', `/api/streak?day=${today()}`);
  assert.deepEqual([s.current, s.playedToday, s.skipsLeft], [1, true, 3]);
});

test('an unknown result is refused', async () => {
  assert.equal((await visitor().call('POST', '/api/streak/maybe')).status, 400);
});

test('visitors start up to the daily cap of puzzles, then get 402', async () => {
  const v = visitor();
  for (let i = 0; i < FREE_PUZZLES; i++) assert.equal((await v.call('POST', '/api/puzzles/start')).status, 201);
  const r = await v.call('POST', '/api/puzzles/start');
  assert.equal(r.status, 402);
  const body = await r.json();
  assert.deepEqual([body.code, body.feature, body.limit], ['limit', 'puzzle', FREE_PUZZLES]);
  assert.equal((await v.json('GET', '/api/me')).usage.puzzle, FREE_PUZZLES);
});

test('solved puzzles are listed once each', async () => {
  const v = visitor();
  await v.call('POST', '/api/puzzles/abc12/solved');
  await v.call('POST', '/api/puzzles/abc12/solved');
  await v.call('POST', '/api/puzzles/xyz99/solved');
  assert.deepEqual((await v.json('GET', '/api/puzzles')).solved.sort(), ['abc12', 'xyz99']);
  assert.equal((await v.call('POST', '/api/puzzles/bad%20id/solved')).status, 400);
});

test('signing in keeps the anonymous streak and solved puzzles', async () => {
  const v = visitor();
  await v.call('POST', '/api/streak/win');
await v.call('POST', '/api/streak/win');
  await v.call('POST', '/api/puzzles/p1/solved');
  const link = await api.magicLink(`streak-${Date.now()}@example.com`);
  await v.call('GET', new URL(link).pathname + new URL(link).search);
  assert.deepEqual(await v.json('GET', '/api/streak'), { current: 1, best: 1, games: 2, mates: 2, puzzles: 0, solved: 0, tries: 0, playedToday: true, skipsLeft: 3, puzzleRating: null });
  assert.deepEqual((await v.json('GET', '/api/puzzles')).solved, ['p1']);
});

test('stats count every game and puzzle, and how many ended in your checkmate or a solve', async () => {
  const v = visitor();
  await v.call('POST', '/api/streak/win');
  await v.call('POST', '/api/streak/loss?kind=game');
  await v.call('POST', '/api/streak/draw');
  await v.call('POST', '/api/streak/win?kind=puzzle');
  await v.call('POST', '/api/streak/loss?kind=puzzle');
  const s = await v.json('GET', '/api/streak');
  assert.deepEqual(s, { current: 1, best: 1, games: 3, mates: 1, puzzles: 2, solved: 1, tries: 0, playedToday: true, skipsLeft: 3, puzzleRating: null });
  assert.equal((await v.call('POST', '/api/streak/win?kind=chess960')).status, 400);
});

test('every challenge started counts one try; a checkmate win completes it', async () => {
  const v = visitor();
  assert.equal((await v.call('POST', '/api/streak/try')).status, 201);
  await v.call('POST', '/api/streak/try');
  await v.call('POST', `/api/streak/win?day=${today()}`);
  const s = await v.json('GET', '/api/streak');
  assert.deepEqual([s.tries, s.mates], [2, 1]);
  const link = await api.magicLink(`tries-${Date.now()}@example.com`);
  await v.call('GET', new URL(link).pathname + new URL(link).search);
  assert.equal((await v.json('GET', '/api/streak')).tries, 2);
});

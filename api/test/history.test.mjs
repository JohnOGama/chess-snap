import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { boot, visitor } from './helpers.mjs';

let api;
before(async () => (api = await boot()));
after(() => api.close());

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const fools = (id, at) => ({
  id,
  kind: 'friend',
  at,
  fen: START,
  moves: ['f2f3', 'e7e5', 'g2g4', 'd8h4'],
  you: 'w',
  result: 'loss',
  reason: 'checkmate',
  against: 'A friend',
});

async function player() {
  const v = visitor(api);
  await v.signIn(`hist-${Date.now()}-${Math.random()}@example.com`);
  return v;
}

test('history needs an account', async () => {
  const v = visitor(api);
  assert.equal((await v.call('GET', '/api/history')).status, 401);
  assert.equal((await v.call('POST', '/api/history', [fools('a1', 1)])).status, 401);
});

test('saved games come back newest first, each id once, only to their owner', async () => {
  const a = await player();
  const b = await player();
  assert.equal((await a.call('POST', '/api/history', [fools('g1', 1000), fools('g2', 2000)])).status, 201);
  await a.call('POST', '/api/history', [fools('g1', 1000)]); // sent again after a sync: no copy
  const { games } = await a.json('GET', '/api/history');
  assert.deepEqual(games.map((g) => g.id), ['g2', 'g1']);
  assert.deepEqual(games[0], fools('g2', 2000));
  assert.deepEqual((await b.json('GET', '/api/history')).games, []);
});

test('bad games are refused', async () => {
  const a = await player();
  for (const bad of [
    { ...fools('x', 1), moves: ['e2e5'] }, // illegal move
    { ...fools('x', 1), fen: 'nope' },
    { ...fools('x', 1), kind: 'chess960' },
    { ...fools('x', 1), id: 'a b' },
    { ...fools('x', 1), against: 'x'.repeat(200) },
  ]) {
    assert.equal((await a.call('POST', '/api/history', [bad])).status, 400, JSON.stringify(bad).slice(0, 80));
  }
  assert.equal((await a.call('POST', '/api/history', 'not a list')).status, 400);
  assert.deepEqual((await a.json('GET', '/api/history')).games, []);
});

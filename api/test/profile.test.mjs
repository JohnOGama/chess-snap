import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { boot, visitor } from './helpers.mjs';

let api;
before(async () => (api = await boot()));
after(() => api.close());

const MATE = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
const OTHER = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const game = (id, fen, moves, result, reason = 'checkmate') => ({ id, kind: 'computer', at: Date.now(), fen, moves, you: 'w', result, reason, against: 'Computer · Club' });

test('a shared profile shows the name, stats, days played and challenge positions to anyone, never the email', async () => {
  const sam = visitor(api);
  const email = `prof-${Date.now()}@example.com`;
  await sam.signIn(email);
  const { user } = await sam.json('GET', '/api/me');
  await sam.call('POST', '/api/history', [
    game('a', MATE, ['d1d8'], 'win'),
    game('b', MATE.replace('0 1', '5 9'), ['d1d2'], 'loss', 'restarted'),
    game('c', OTHER, ['e1e2'], 'loss', 'restarted'),
    game('d', START, ['e2e4'], 'loss', 'restarted'), // the starting position is not a challenge
    { ...game('e', START, ['e2e4'], 'loss'), kind: 'friend' }, // other kinds count as days only
  ]);
  await sam.call('POST', '/api/streak/win?kind=puzzle');

  const r = await visitor(api).call('GET', `/api/profile/${user.id}`);
  assert.equal(r.status, 200);
  const p = await r.json();
  assert.equal(p.name, email.split('@')[0]);
  assert.equal(p.streak.current, 1);
  assert.deepEqual([p.streak.solved, p.streak.puzzles], [1, 1]);
  assert.equal(p.played.length, 5);
  assert.deepEqual(p.challenges.map((c) => c.fen).sort(), [MATE, MATE.replace('0 1', '5 9'), OTHER].sort());
  assert.deepEqual(Object.keys(p.challenges[0]).sort(), ['at', 'fen', 'result']);
  assert.ok(!JSON.stringify(p).includes(email), 'no email');
});

test('an unknown profile is 404', async () => {
  assert.equal((await visitor(api).call('GET', '/api/profile/nobody-here')).status, 404);
});

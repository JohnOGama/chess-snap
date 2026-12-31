import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { boot, visitor } from './helpers.mjs';

let api;
before(async () => (api = await boot()));
after(() => api.close());

let n = 0;
/** A signed-in browser with a new account. */
async function player(name) {
  const v = visitor(api);
  const user = await v.signIn(`${name}-${Date.now()}-${n++}@example.com`);
  return { ...v, user };
}

test('friends and online games need an account', async () => {
  const v = visitor(api);
  assert.equal((await v.call('GET', '/api/friends')).status, 401);
  assert.equal((await v.call('POST', '/api/games')).status, 401);
});

test('opening a friend code makes two people friends, once, and never with yourself', async () => {
  const a = await player('ann');
  const b = await player('bob');
  const { code } = await a.json('GET', '/api/friends');
  assert.match(code, /^[a-z0-9]{8}$/);
  assert.equal((await a.call('POST', `/api/friends/add/${code}`)).status, 400);
  assert.equal((await b.call('POST', '/api/friends/add/nope1234')).status, 404);
  assert.equal((await b.call('POST', `/api/friends/add/${code}`)).status, 201);
  await b.call('POST', `/api/friends/add/${code}`);
  const listA = await a.json('GET', '/api/friends');
  const listB = await b.json('GET', '/api/friends');
  assert.deepEqual(listA.friends.map((f) => f.id), [b.user.id]);
  assert.deepEqual(listB.friends.map((f) => f.id), [a.user.id]);
  assert.equal(listA.friends[0].current, 0);
  await a.call('DELETE', `/api/friends/${b.user.id}`);
  assert.deepEqual((await b.json('GET', '/api/friends')).friends, []);
});

test('an online game: invite, join, legal moves in turn, mate ends it and counts for both', async () => {
  const a = await player('white');
  const b = await player('black');
  const fen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
  const { id } = await a.json('POST', `/api/games?side=w&fen=${encodeURIComponent(fen)}`);
  let g = await a.json('GET', `/api/games/${id}`);
  assert.deepEqual([g.status, g.you, g.black], ['waiting', 'w', null]);

  assert.equal((await a.call('POST', `/api/games/${id}/join`)).status, 400); // your own game
  assert.equal((await b.call('POST', `/api/games/${id}/join`)).status, 201);
  g = await b.json('GET', `/api/games/${id}`);
  assert.deepEqual([g.status, g.you, g.white.id], ['active', 'b', a.user.id]);
  assert.match(g.white.name, /^white-/); // no account name: the start of the email
  // Joining a game makes you friends.
  assert.deepEqual((await b.json('GET', '/api/friends')).friends.map((f) => f.id), [a.user.id]);

  assert.equal((await b.call('POST', `/api/games/${id}/move/g8h8`)).status, 400); // not your turn
  assert.equal((await a.call('POST', `/api/games/${id}/move/a1b3`)).status, 400); // illegal
  assert.equal((await a.call('POST', `/api/games/${id}/move/a1a8`)).status, 201);
  g = await b.json('GET', `/api/games/${id}`);
  assert.deepEqual([g.status, g.result, g.reason, g.moves], ['over', 'w', 'checkmate', ['a1a8']]);
  assert.equal((await a.json('GET', '/api/streak')).mates, 1);
  assert.equal((await b.json('GET', '/api/streak')).games, 1);
  assert.equal((await a.call('POST', `/api/games/${id}/move/g1g2`)).status, 400); // game over

  const friend = (await a.json('GET', '/api/friends')).friends[0];
  assert.deepEqual(friend.record, { wins: 1, losses: 0, draws: 0 });
});

test('resigning ends the game; a third person cannot join a full game', async () => {
  const a = await player('a');
  const b = await player('b');
  const c = await player('c');
  const { id } = await a.json('POST', '/api/games?side=b');
  await b.call('POST', `/api/games/${id}/join`);
  assert.equal((await c.call('POST', `/api/games/${id}/join`)).status, 409);
  await a.call('POST', `/api/games/${id}/resign`);
  const g = await b.json('GET', `/api/games/${id}`);
  assert.deepEqual([g.status, g.result, g.reason], ['over', 'w', 'resigned']);
});

test('a challenge to a friend shows on their list, and only they can take the seat', async () => {
  const a = await player('a');
  const b = await player('b');
  const c = await player('c');
  await b.call('POST', `/api/friends/add/${(await a.json('GET', '/api/friends')).code}`);
  const { id } = await a.json('POST', `/api/games?side=w&opponent=${b.user.id}`);
  assert.deepEqual((await b.json('GET', '/api/friends')).games.map((g) => g.id), [id]);
  assert.equal((await c.call('POST', `/api/games/${id}/join`)).status, 403);
  assert.equal((await b.call('POST', `/api/games/${id}/join`)).status, 201);
});

test('waiting for a move returns as soon as the other player moves', async () => {
  const a = await player('a');
  const b = await player('b');
  const { id } = await a.json('POST', '/api/games?side=w');
  await b.call('POST', `/api/games/${id}/join`);
  const { version } = await b.json('GET', `/api/games/${id}`);
  const started = Date.now();
  const waiting = b.json('GET', `/api/games/${id}?after=${version}`);
  setTimeout(() => a.call('POST', `/api/games/${id}/move/e2e4`), 300);
  const g = await waiting;
  assert.deepEqual(g.moves, ['e2e4']);
  assert.ok(Date.now() - started < 5000);
});

test('a new game link replaces your waiting one; challenges are one per friend', async () => {
  const a = await player('a');
  const b = await player('b');
  await b.call('POST', `/api/friends/add/${(await a.json('GET', '/api/friends')).code}`);
  const first = (await a.json('POST', '/api/games?side=w')).id;
  const second = (await a.json('POST', '/api/games?side=b')).id;
  const challenge = (await a.json('POST', `/api/games?side=w&opponent=${b.user.id}`)).id;
  assert.deepEqual((await a.json('GET', '/api/friends')).games.map((g) => g.id).sort(), [second, challenge].sort());
  assert.equal((await a.call('GET', `/api/games/${first}`)).status, 404);
  const again = (await a.json('POST', `/api/games?side=w&opponent=${b.user.id}`)).id;
  assert.deepEqual((await b.json('GET', '/api/friends')).games.map((g) => g.id), [again]);
});

test('a waiting game can be deleted by its creator or the invited friend, nobody else, and not once started', async () => {
  const a = await player('a');
  const b = await player('b');
  const c = await player('c');
  await b.call('POST', `/api/friends/add/${(await a.json('GET', '/api/friends')).code}`);
  const link = (await a.json('POST', '/api/games?side=w')).id;
  assert.equal((await c.call('DELETE', `/api/games/${link}`)).status, 403);
  assert.equal((await a.call('DELETE', `/api/games/${link}`)).status, 200);
  assert.equal((await a.call('GET', `/api/games/${link}`)).status, 404);
  assert.equal((await a.call('DELETE', `/api/games/${link}`)).status, 404);
  const challenge = (await a.json('POST', `/api/games?side=w&opponent=${b.user.id}`)).id;
  assert.equal((await b.call('DELETE', `/api/games/${challenge}`)).status, 200); // declined
  assert.deepEqual((await a.json('GET', '/api/friends')).games, []);
  const played = (await a.json('POST', '/api/games?side=w')).id;
  await c.call('POST', `/api/games/${played}/join`);
  assert.equal((await a.call('DELETE', `/api/games/${played}`)).status, 409);
});

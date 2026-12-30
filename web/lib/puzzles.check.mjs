// Run: npm test -w web  (needs Node 22.6+ for --experimental-strip-types)
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { findKey, isForcedMate, pickPuzzle, PUZZLES } from './puzzles.ts';

for (const { fen } of PUZZLES) {
  const game = new Chess(fen);
  assert.equal(game.turn(), 'b', `${fen}: Black should move`);
  const key = findKey(game);
  assert.ok(key, `${fen}: no winning first move`);
  game.move(key);
  assert.ok(!game.isCheckmate(), `${fen}: mate in 1, not 2`);
  assert.ok(isForcedMate(game), `${fen}: ${key.san} does not force mate`);
  for (const reply of game.moves()) {
    game.move(reply);
    assert.ok(game.moves().some((m) => { game.move(m); const mate = game.isCheckmate(); game.undo(); return mate; }), `${fen}: no mate after ${reply}`);
    game.undo();
  }
}

// A refresh never repeats the puzzle just shown.
const store = new Map();
globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
let last = pickPuzzle();
for (let i = 0; i < 200; i++) {
  const next = pickPuzzle();
  assert.notEqual(next, last);
  assert.ok(next >= 0 && next < PUZZLES.length);
  last = next;
}

console.log(`ok: ${PUZZLES.length} puzzles are mate in 2, no repeats`);

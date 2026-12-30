// Run: npm test -w web. Checks the puzzle files, level unlocking, puzzle answers and shared links.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { checkAnswer, LEVELS, nextPuzzle, unlocked } from './puzzleLevels.ts';
import { localDay, percent, sharedFen, shareUrl, streakNote, tierFor } from './progress.ts';

// Every puzzle file replays legally from start to end.
for (const level of LEVELS) {
  const list = JSON.parse(readFileSync(new URL(`../public/puzzles/${level.key}.json`, import.meta.url)));
  assert.ok(list.length >= 100, `${level.key}: too few puzzles`);
  for (const p of list) {
    const game = new Chess(p.fen);
    for (const uci of p.moves.split(' ')) game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    assert.ok(p.rating >= level.min && p.rating < level.max, `${p.id}: rating outside ${level.key}`);
  }
}

// The first level is always open; the next opens after 10 solves in the one before.
const ids = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
const pawn = ids(20);
assert.equal(unlocked(0, []), true);
assert.equal(unlocked(1, [pawn.slice(0, 9).map((p) => p.id)].flat(), [pawn]), false);
assert.equal(unlocked(1, pawn.slice(0, 10).map((p) => p.id), [pawn]), true);

// Next puzzle: first unsolved after the current one, wrapping round; null when all are done.
assert.equal(nextPuzzle(pawn, ['p0', 'p1'], -1), 2);
assert.equal(nextPuzzle(pawn, ['p0'], 2), 3);
assert.equal(nextPuzzle(pawn, ['p1'], 19), 0);
assert.equal(nextPuzzle(pawn, pawn.map((p) => p.id), 0), null);

// The expected move is right; any other move that mates is right too.
const mate = new Chess('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
assert.equal(checkAnswer(mate, 'a1a8', 'a1a8'), true);
assert.equal(checkAnswer(mate, 'a1a2', 'a1a8'), false);
const twoMates = new Chess('6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1');
assert.equal(checkAnswer(twoMates, 'b1b8', 'a1a8'), true);

// Shared links carry a valid position only.
const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
assert.equal(sharedFen(new URL(shareUrl('https://x.test', fen)).searchParams.get('fen')), fen);
assert.equal(sharedFen('not a position'), null);
assert.equal(sharedFen(undefined), null);

// Streak badges: one per milestone, the highest reached.
assert.equal(tierFor(9), null);
assert.equal(tierFor(10)?.at, 10);
assert.equal(tierFor(499)?.at, 200);
assert.equal(tierFor(1000)?.at, 1000);
assert.equal(percent(1, 3), 33);
assert.equal(percent(0, 0), 0);

console.log('progress checks passed');

// Day streak helpers: the local date, and the line under the streak.
assert.equal(localDay(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
assert.match(streakNote(null), /Finish a game or puzzle to start/);
assert.match(streakNote({ current: 4, best: 6, playedToday: true, skipsLeft: 3 }), /^4 days in a row\. Today counts/);
assert.match(streakNote({ current: 1, best: 1, playedToday: false, skipsLeft: 1 }), /1 day in a row\. Play today to keep it: 1 skip left/);
console.log('day streak checks passed');

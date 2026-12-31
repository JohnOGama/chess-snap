// Run: npm test -w web. Checks the puzzle files, level unlocking, puzzle answers and shared links.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { checkAnswer, LEVELS, nextPuzzle, unlocked } from './puzzleLevels.ts';
import { challengeStats, localDay, percent, sharedFen, shareUrl, streakNote, tierFor } from './progress.ts';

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

// Captured pieces come from what is missing on the board; promotions never count as missing.
const { material } = await import('./material.ts');
assert.deepEqual(material('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), { w: [], b: [], lead: 0 });
assert.deepEqual(material('rnbqkb1r/pppppppp/8/8/8/8/1PPPPPPP/RNBQKBNR w KQkq - 0 1'), { w: ['n'], b: ['p'], lead: 2 });
assert.deepEqual(material('4k3/8/8/8/8/8/8/QQ2K3 w - - 0 1').b, ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p', 'n', 'n', 'b', 'b', 'r', 'r']);
console.log('captured pieces checks passed');

// Move quality: rated from the evaluation before (mover to move) and after (opponent to move).
const { classify, winChance } = await import('./moveQuality.ts');
const quiet = { piece: 'p', hanging: false };
assert.equal(winChance(0), 50);
assert.equal(classify({ best: 'e2e4', top: 30, second: 20 }, { best: null, top: -30, second: null }, { ...quiet, uci: 'e2e4' }), 'best');
assert.equal(classify({ best: 'e2e4', top: 30, second: 20 }, { best: null, top: -10, second: null }, { ...quiet, uci: 'd2d4' }), 'excellent');
assert.equal(classify({ best: 'e2e4', top: 30, second: 20 }, { best: null, top: 900, second: null }, { ...quiet, uci: 'f2f3' }), 'blunder');
assert.equal(classify({ best: 'e2e4', top: 30, second: 20 }, { best: null, top: 150, second: null }, { ...quiet, uci: 'f2f3' }), 'mistake');
// The only good move is great; a sound sacrifice of a piece is brilliant.
assert.equal(classify({ best: 'e2e4', top: 50, second: -400 }, { best: null, top: -50, second: null }, { ...quiet, uci: 'e2e4' }), 'great');
assert.equal(classify({ best: 'c4f7', top: 120, second: 40 }, { best: null, top: -120, second: null }, { uci: 'c4f7', piece: 'b', captured: 'p', hanging: true }), 'brilliant');
console.log('move quality checks passed');
// Book early in a game from the start; Miss when the opponent's error is not punished.
assert.equal(classify({ best: 'e2e4', top: 30, second: 20 }, { best: null, top: -25, second: null }, { ...quiet, uci: 'd2d4', book: true }), 'book');
const { bookPositions, isBook } = await import('./openings.ts');
assert.ok(bookPositions().size > 300, 'every opening line replays legally');
assert.equal(isBook('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'), true);
assert.equal(isBook('rnbqkbnr/pppppppp/8/8/8/7P/PPPPPPP1/RNBQKBNR b KQkq - 0 1'), false);
assert.equal(classify({ best: 'd1h5', top: 600, second: 300 }, { best: null, top: -150, second: null }, { ...quiet, uci: 'a2a3', afterError: true }), 'miss');
console.log('book and miss checks passed');
// Accuracy: perfect moves score 100, big losses pull it down.
const { accuracy } = await import('./moveQuality.ts');
assert.equal(accuracy([]), null);
assert.equal(accuracy([0, 0]), 100);
assert.ok(accuracy([0, 40]) < 70 && accuracy([0, 40]) > 50);
console.log('accuracy checks passed');

// Challenges: computer games from a position other than the start, grouped by position (move counters ignored).
{
  const P = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  const g = (fen, result, at, kind = 'computer') => ({ id: String(at), kind, at, fen, moves: [], you: 'w', result, reason: 'x', against: 'Computer' });
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const c = challengeStats([
    g(P, 'win', 5), g(P.replace('0 1', '3 9'), 'loss', 4), g('8/8/8/8/8/8/k7/K6Q w - - 0 1', 'draw', 3),
    g(START, 'win', 2), g(P, 'win', 1, 'puzzle'),
  ]);
  assert.equal(c.list.length, 2);
  assert.deepEqual([c.list[0].attempts, c.list[0].wins, c.list[0].last], [2, 1, 5]);
  assert.deepEqual([c.attempts, c.wins, c.solved], [3, 1, 1]);
  assert.equal(percent(c.wins, c.attempts), 33);
  assert.deepEqual(challengeStats([]), { list: [], attempts: 0, wins: 0, solved: 0 });
}
console.log('challenge checks passed');

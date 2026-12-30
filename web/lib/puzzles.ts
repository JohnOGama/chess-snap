import { Chess } from 'chess.js';

/** Black to move, mate in 2. Each was checked with a brute-force search, and Chess Snap reads each image. */
export const PUZZLES = [
  { fen: '3r2k1/Q4ppp/p7/1p6/3q4/1P6/P4PPP/2R3K1 b - - 0 1', image: '/examples/puzzle-1.png' },
  { fen: '6k1/5ppp/8/2q5/Q7/7n/PP4PP/5R1K b - - 0 1', image: '/examples/puzzle-2.png' },
  { fen: '6k1/1Q3ppp/8/3r4/5p1q/8/PP4PP/6RK b - - 0 1', image: '/examples/puzzle-3.png' },
  { fen: '3r2k1/1Q3ppp/8/8/8/8/3r1PPP/2R3K1 b - - 0 1', image: '/examples/puzzle-4.png' },
  { fen: '4r1k1/5ppp/8/8/8/8/1Q2pPPP/R5K1 b - - 0 1', image: '/examples/puzzle-5.png' },
];

const SEEN = 'chess-snap-puzzle';

/** A random puzzle index, never the one shown last. */
export function pickPuzzle(avoid?: number) {
  const last = avoid ?? Number(sessionStorage.getItem(SEEN) ?? -1);
  let next = Math.floor(Math.random() * (PUZZLES.length - 1));
  if (next >= last && last >= 0) next++;
  sessionStorage.setItem(SEEN, String(next));
  return next;
}

/** True when the side to move has a mate in one. */
function mateInOne(game: Chess) {
  return game.moves().some((san) => {
    game.move(san);
    const mate = game.isCheckmate();
    game.undo();
    return mate;
  });
}

/** After the attacker's move: true when every defence still allows mate in one. */
export function isForcedMate(game: Chess) {
  const replies = game.moves();
  if (!replies.length) return false;
  return replies.every((san) => {
    game.move(san);
    const ok = mateInOne(game);
    game.undo();
    return ok;
  });
}

/** A move for the side to move that mates now or forces mate next move. */
export function findKey(game: Chess) {
  return game.moves({ verbose: true }).find((m) => {
    game.move(m);
    const ok = game.isCheckmate() || isForcedMate(game);
    game.undo();
    return ok;
  });
}

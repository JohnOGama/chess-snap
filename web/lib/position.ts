import { Chess, type Square } from 'chess.js';

/** Square name -> piece code such as "wK" or "bP". */
export type Pieces = Partial<Record<Square, string>>;
export type Turn = 'w' | 'b';

const FILES = 'abcdefgh';

export function fromGrid(grid: (string | null)[][]): Pieces {
  const pieces: Pieces = {};
  grid.forEach((row, r) =>
    row.forEach((piece, c) => {
      if (piece) pieces[`${FILES[c]}${8 - r}` as Square] = piece;
    }),
  );
  return pieces;
}

export const START: Pieces = fromGrid(
  ['RNBQKBNR', 'PPPPPPPP', '', '', '', '', 'pppppppp', 'rnbqkbnr'].reverse().map((row) =>
    Array.from({ length: 8 }, (_, i) => (row[i] ? (row[i] === row[i].toUpperCase() ? 'w' : 'b') + row[i].toUpperCase() : null)),
  ),
);

/** For screenshots taken from Black's side of the board. */
export function rotate(pieces: Pieces): Pieces {
  return Object.fromEntries(
    Object.entries(pieces).map(([square, piece]) => [
      `${FILES[7 - FILES.indexOf(square[0])]}${9 - Number(square[1])}`,
      piece,
    ]),
  );
}

export function toFen(pieces: Pieces, turn: Turn) {
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = '';
    let empty = 0;
    for (const file of FILES) {
      const piece = pieces[`${file}${rank}` as Square];
      if (!piece) {
        empty++;
        continue;
      }
      if (empty) row += empty;
      empty = 0;
      row += piece[0] === 'w' ? piece[1] : piece[1].toLowerCase();
    }
    rows.push(row + (empty || ''));
  }
  // A screenshot cannot show castling history, so allow it when king and rook are at home.
  let castling = '';
  if (pieces.e1 === 'wK') castling += (pieces.h1 === 'wR' ? 'K' : '') + (pieces.a1 === 'wR' ? 'Q' : '');
  if (pieces.e8 === 'bK') castling += (pieces.h8 === 'bR' ? 'k' : '') + (pieces.a8 === 'bR' ? 'q' : '');
  return `${rows.join('/')} ${turn} ${castling || '-'} - 0 1`;
}

/** Why this position cannot be played, or null when it can. */
export function problemWith(pieces: Pieces, turn: Turn): string | null {
  const squares = (code: string) =>
    Object.entries(pieces).filter(([, p]) => p === code).map(([s]) => s as Square);
  if (squares('wK').length !== 1) return 'There must be exactly one white king.';
  if (squares('bK').length !== 1) return 'There must be exactly one black king.';
  if (Object.entries(pieces).some(([s, p]) => p?.[1] === 'P' && (s[1] === '1' || s[1] === '8'))) {
    return 'Pawns cannot be on the first or last rank.';
  }
  try {
    const game = new Chess(toFen(pieces, turn));
    const waiting = turn === 'w' ? 'b' : 'w';
    if (game.isAttacked(squares(`${waiting}K`)[0], turn)) {
      const name = waiting === 'w' ? 'White' : 'Black';
      return `${name} is in check but it is not ${name}'s turn. Change who moves.`;
    }
  } catch (error) {
    return error instanceof Error ? error.message : 'Invalid position.';
  }
  return null;
}

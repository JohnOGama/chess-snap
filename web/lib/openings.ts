import { Chess } from 'chess.js';

/**
 * A small opening book: the main lines of common openings, as positions. A move is "Book" when the
 * position after it is one of these (any move order reaching it counts). Not a full database: rare
 * lines are rated by the engine like any other move.
 */
const LINES = [
  // 1.e4 e5
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', // Ruy Lopez
  'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5', // Berlin
  'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6', // Exchange Ruy
  'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', // Italian
  'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5', // Evans Gambit
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5', // Two Knights
  'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6', // Scotch
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6',
  'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O', // Four Knights
  'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5', // Petroff
  'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7', // Philidor
  'e4 e5 f4 exf4 Nf3 g5', // King's Gambit
  'e4 e5 Nc3 Nf6 f4 d5', // Vienna
  'e4 e5 Bc4 Nf6 d3 c6',
  // Sicilian
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6', // Najdorf
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O', // Dragon
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6', // Sveshnikov
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7',
  'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7', // Taimanov
  'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Nf6', // Kan
  'e4 c5 Nf3 d6 Bb5+ Bd7 Bxd7+ Qxd7',
  'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6', // Closed
  'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3', // Alapin
  'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6',
  'e4 c5 d4 cxd4 c3 dxc3 Nxc3', // Smith-Morra
  // French, Caro-Kann, others
  'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7', // Winawer
  'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7',
  'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6', // Advance French
  'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5', // Tarrasch
  'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6', // Caro-Kann classical
  'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5', // Advance Caro
  'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6',
  'e4 c6 Nc3 d5 Nf3 Bg4',
  'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6', // Scandinavian
  'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6',
  'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O', // Pirc
  'e4 g6 d4 Bg7 Nc3 d6', // Modern
  'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4', // Alekhine
  // 1.d4
  'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6', // QGD
  'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6',
  'd4 d5 c4 e6 Nf3 Nf6 g3 Be7 Bg2 O-O', // Catalan
  'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5', // QGA
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5', // Slav
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7', // Semi-Slav
  'd4 d5 c4 Nc6 Nc3 dxc4', // Chigorin
  'd4 d5 Nf3 Nf6 Bf4 e6 e3 c5 c3 Nc6', // London
  'd4 Nf6 Bf4 d5 e3 e6 Nf3 c5',
  'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2',
  'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5', // Nimzo-Indian
  'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3',
  'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4+', // Queen's Indian
  'd4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Qe7', // Bogo
  'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6', // King's Indian
  'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7', // Grünfeld
  'd4 Nf6 c4 c5 d5 b5 cxb5 a6', // Benko
  'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6', // Benoni
  'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O',
  'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7', // Dutch
  'd4 f5 c4 Nf6 Nc3 e6',
  'd4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O',
  // Flank openings
  'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5', // English
  'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7',
  'c4 Nf6 Nc3 e6 Nf3 d5 d4',
  'c4 e6 Nc3 d5 d4 Nf6',
  'Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4', // Réti
  'Nf3 Nf6 c4 g6 Nc3 Bg7 e4 d6 d4 O-O',
  'Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7',
  'g3 d5 Bg2 Nf6 Nf3 c6',
  'b3 e5 Bb2 Nc6 e3 d5', // Larsen
  'f4 d5 Nf3 Nf6 e3 g6', // Bird
];

/** Piece placement, side to move and castling: enough to know a position, whatever the move counters. */
export const positionKey = (fen: string) => fen.split(' ').slice(0, 3).join(' ');

let book: Set<string> | null = null;

/** Every position on the lines above, built once on first use. */
export function bookPositions(): Set<string> {
  if (book) return book;
  book = new Set();
  for (const line of LINES) {
    const chess = new Chess();
    for (const san of line.split(' ')) {
      chess.move(san);
      book.add(positionKey(chess.fen()));
    }
  }
  return book;
}

export const isBook = (fenAfter: string) => bookPositions().has(positionKey(fenAfter));

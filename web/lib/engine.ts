'use client';

/**
 * Stockfish in a Web Worker. No AI service: it is a normal chess engine
 * (alpha-beta search with a small neural evaluation) compiled to WebAssembly,
 * running on the visitor's own machine.
 */

export const LEVELS = [
  { name: 'Casual', skill: 2, ms: 250 },
  { name: 'Club', skill: 8, ms: 500 },
  { name: 'Strong', skill: 15, ms: 800 },
  { name: 'Best', skill: 20, ms: 1200 },
] as const;

export type Level = (typeof LEVELS)[number];

let worker: Worker | null = null;
let pending: ((uci: string | null) => void) | null = null;
// Each cancelled search still answers with one bestmove for its old position; skip those.
let stale = 0;

function engine() {
  if (!worker) {
    worker = new Worker('/engine/stockfish-19-lite-single.js');
    worker.onmessage = (e: MessageEvent<string>) => {
      const line = String(e.data);
      if (!line.startsWith('bestmove')) return;
      if (stale > 0) {
        stale--;
        return;
      }
      if (pending) {
        const uci = line.split(' ')[1];
        const done = pending;
        pending = null;
        done(uci && uci !== '(none)' ? uci : null);
      }
    };
    worker.postMessage('uci');
    worker.postMessage('isready');
  }
  return worker;
}

/**
 * The engine's move for `fen` in UCI form (e2e4, e7e8q), or null if there is none.
 * A new request cancels the one before it; the cancelled one resolves to null.
 */
export function bestMove(fen: string, level: Level = LEVELS[3]): Promise<string | null> {
  const w = engine();
  if (pending) {
    pending(null);
    pending = null;
    stale++;
    w.postMessage('stop');
  }
  return new Promise((resolve) => {
    pending = resolve;
    w.postMessage(`setoption name Skill Level value ${level.skill}`);
    w.postMessage(`position fen ${fen}`);
    w.postMessage(`go movetime ${level.ms}`);
  });
}

/** Split a UCI move into chess.js move fields. */
export function fromUci(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

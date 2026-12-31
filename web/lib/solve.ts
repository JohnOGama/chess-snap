'use client';

import { Chess } from 'chess.js';

/** The answer to a position: the engine's main line in SAN, and mate in N or the score for the side to move. */
export interface Answer {
  /** Moves in SAN, starting with the side to move. */
  line: string[];
  /** First move in UCI, for the arrow. */
  first: string;
  /** Mate in this many of your moves (negative: you get mated), or null. */
  mate: number | null;
  /** Centipawns for the side to move when there is no mate. */
  cp: number;
}

// Its own Stockfish, so a search never cancels (or is cancelled by) the computer's moves in Game.
let worker: Worker | null = null;
let queue: Promise<unknown> = Promise.resolve();

/**
 * Searches `fen` at full strength for up to `ms` and returns its best line, or null when the game is over.
 * Calls run one after another.
 */
export function solve(fen: string, ms = 2500): Promise<Answer | null> {
  const run = queue.then(() => search(fen, ms));
  queue = run.catch(() => null);
  return run;
}

function search(fen: string, ms: number): Promise<Answer | null> {
  worker ??= new Worker('/engine/stockfish-19-lite-single.js');
  const w = worker;
  return new Promise((resolve) => {
    let last: { mate: number | null; cp: number; pv: string[] } | null = null;
    w.onmessage = (e: MessageEvent<string>) => {
      const line = String(e.data);
      if (line.startsWith('info') && line.includes(' pv ') && line.includes(' score ')) {
        const t = line.split(' ');
        const kind = t[t.indexOf('score') + 1];
        const value = Number(t[t.indexOf('score') + 2]);
        if (t.includes('multipv') && t[t.indexOf('multipv') + 1] !== '1') return;
        last = { mate: kind === 'mate' ? value : null, cp: kind === 'cp' ? value : 0, pv: t.slice(t.indexOf('pv') + 1) };
      } else if (line.startsWith('bestmove')) {
        resolve(last ? toAnswer(fen, last) : null);
      }
    };
    w.postMessage('uci');
    w.postMessage('setoption name MultiPV value 1');
    w.postMessage('setoption name Skill Level value 20');
    w.postMessage(`position fen ${fen}`);
    w.postMessage(`go movetime ${ms}`);
  });
}

/** Replays the engine's line to SAN; a mate line stops at the mate, others at 6 moves. */
export function toAnswer(fen: string, found: { mate: number | null; cp: number; pv: string[] }): Answer | null {
  const chess = new Chess(fen);
  const line: string[] = [];
  const limit = found.mate && found.mate > 0 ? found.mate * 2 - 1 : 6;
  for (const uci of found.pv.slice(0, limit)) {
    try {
      line.push(chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san);
    } catch {
      break;
    }
  }
  if (!line.length) return null;
  return { line, first: found.pv[0], mate: found.mate, cp: found.cp };
}

/** "1. Qh7+ Kxh7 2. Rh3#", numbered from the position's move number ("12… Kg8" when Black starts). */
export function numbered(fen: string, line: string[]): string {
  const [, turn, , , , full] = fen.split(' ');
  let n = Number(full) || 1;
  let black = turn === 'b';
  const out: string[] = [];
  line.forEach((san, i) => {
    if (!black) out.push(`${n}. ${san}`);
    else out.push(i === 0 ? `${n}… ${san}` : san);
    if (black) n++;
    black = !black;
  });
  return out.join(' ');
}

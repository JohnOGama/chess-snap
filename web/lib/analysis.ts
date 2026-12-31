'use client';

import { Chess } from 'chess.js';
import { useEffect, useSyncExternalStore } from 'react';
import { mateScore, MATE, type Eval } from './moveQuality';

/**
 * A second Stockfish worker that only evaluates positions for move quality, so it never delays the
 * computer's moves (that worker is in engine.ts). One position at a time, newest request first,
 * every answer cached by FEN for the session.
 */
const MOVETIME = 350;
const cache = new Map<string, Eval>();
const listeners = new Set<() => void>();
let version = 0;
let queue: string[] = [];
let current: string | null = null;
let lines: Record<number, { score: number; move: string }> = {};
let worker: Worker | null = null;

function publish(fen: string, e: Eval) {
  cache.set(fen, e);
  version++;
  listeners.forEach((l) => l());
}

function engine() {
  if (worker) return worker;
  worker = new Worker('/engine/stockfish-19-lite-single.js');
  worker.onmessage = (ev: MessageEvent<string>) => {
    const line = String(ev.data);
    if (line.startsWith('info') && line.includes(' score ') && line.includes(' pv ')) {
      const t = line.split(' ');
      const pv = Number(t[t.indexOf('multipv') + 1] || 1);
      const kind = t[t.indexOf('score') + 1];
      const value = Number(t[t.indexOf('score') + 2]);
      lines[pv] = { score: kind === 'mate' ? mateScore(value) : value, move: t[t.indexOf('pv') + 1] };
    } else if (line.startsWith('bestmove') && current) {
      const best = line.split(' ')[1];
      publish(current, { best: best && best !== '(none)' ? best : null, top: lines[1]?.score ?? 0, second: lines[2]?.score ?? null });
      current = null;
      pump();
    }
  };
  worker.postMessage('uci');
  worker.postMessage('setoption name MultiPV value 2');
  worker.postMessage('isready');
  return worker;
}

function pump() {
  if (current) return;
  while (queue.length) {
    const fen = queue.pop()!; // newest first
    if (cache.has(fen)) continue;
    // Finished positions need no engine.
    const chess = new Chess(fen);
    if (chess.isGameOver()) {
      publish(fen, { best: null, top: chess.isCheckmate() ? -MATE : 0, second: null });
      continue;
    }
    current = fen;
    lines = {};
    const w = engine();
    w.postMessage(`position fen ${fen}`);
    w.postMessage(`go movetime ${MOVETIME}`);
    return;
  }
}

/** Evaluations for these positions, filled in as the engine answers. Pass [] to ask for nothing. */
export function useEvals(fens: string[]): Map<string, Eval> {
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => version,
    () => 0,
  );
  const key = fens.join('|');
  useEffect(() => {
    const missing = fens.filter((f) => !cache.has(f));
    if (!missing.length) return;
    // Drop what the board no longer needs (an undo, a new game); ask for the rest.
    queue = missing;
    pump();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return cache;
}

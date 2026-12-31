import { Chess, type Move } from 'chess.js';
import { useEffect, useRef } from 'react';
import { useEvals } from './analysis';
import { accuracy, classify, lossOf, QUALITY, type Quality, type SideReport } from './moveQuality';
import { isBook } from './openings';
import { playBrilliant } from './sound';

/**
 * Rates every move of a game: a second engine evaluates each position once, and each move is rated
 * from the evaluation before and after it. Nothing is asked of the engine while `on` is false.
 * `history` is chess.js's verbose history from `fen`, or null while the game is still loading.
 * Returns each move's rating (null until rated) and the report: accuracy and counts per side.
 *
 * `chime(i)` says whether move i plays the brilliant sound when its rating arrives. It plays once per
 * move; the last two moves are checked, as a rating can land after the reply. Moves already there when
 * the history first arrives (a review, a reopened game) never chime.
 */
export function useMoveQuality(fen: string, history: Move[] | null, on: boolean, chime: (i: number) => boolean) {
  const moves = history ?? [];
  const positions = [fen, ...moves.map((m) => m.after)];
  const evals = useEvals(on && history ? positions : []);
  const qualities: (Quality | null)[] = [];
  moves.forEach((m, i) => {
    const before = evals.get(positions[i]);
    const after = evals.get(positions[i + 1]);
    if (!on || !before || !after) return qualities.push(null);
    const prev = qualities[i - 1];
    qualities.push(
      classify(before, after, {
        uci: m.from + m.to + (m.promotion ?? ''),
        piece: m.piece,
        captured: m.captured,
        hanging: new Chess(m.after).isAttacked(m.to, m.color === 'w' ? 'b' : 'w'),
        book: isBook(m.after),
        afterError: prev === 'mistake' || prev === 'blunder' || prev === 'miss',
      }),
    );
  });

  const chimed = useRef<Set<string> | null>(null);
  if (history) chimed.current ??= new Set(history.map((m, i) => `${i} ${m.after}`));
  const brilliant = moves
    .flatMap((m, i) => (i >= moves.length - 2 && qualities[i] === 'brilliant' && chime(i) ? [`${i} ${m.after}`] : []))
    .join('|');
  useEffect(() => {
    const seen = chimed.current;
    if (!seen) return;
    const fresh = brilliant.split('|').filter((k) => k && !seen.has(k));
    fresh.forEach((k) => seen.add(k));
    if (fresh.length) playBrilliant();
  }, [brilliant]);

  // The game report: accuracy and how many moves of each rating, per side. Complete once every move is rated.
  const side = (color: 'w' | 'b'): SideReport => {
    const counts = Object.fromEntries(Object.keys(QUALITY).map((q) => [q, 0])) as Record<Quality, number>;
    const losses: number[] = [];
    moves.forEach((m, i) => {
      const q = qualities[i];
      if (m.color !== color || !q) return;
      counts[q]++;
      if (q !== 'book') losses.push(lossOf(evals.get(positions[i])!, evals.get(positions[i + 1])!));
    });
    return { accuracy: accuracy(losses), counts };
  };
  const report = { w: side('w'), b: side('b'), rated: qualities.filter(Boolean).length, total: moves.length };
  return { qualities, report };
}

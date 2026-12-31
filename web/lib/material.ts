/** Pieces each side has taken, worked out from what is missing on the board (so a scanned position works too). */
const FULL = { p: 8, n: 2, b: 2, r: 2, q: 1 } as const;
export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 } as const;
export type Taken = keyof typeof FULL;

export interface Material {
  /** Black pieces White has taken, and White pieces Black has taken, pawns first. */
  w: Taken[];
  b: Taken[];
  /** White's material lead in pawns (negative when Black is ahead). */
  lead: number;
}

export function material(fen: string): Material {
  const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of fen.split(' ')[0]) {
    const t = ch.toLowerCase();
    if (t in FULL) count[ch === t ? 'b' : 'w'][t as Taken]++;
  }
  // A promoted piece is not "missing", so a missing count never goes below 0.
  const missing = (side: 'w' | 'b') =>
    (Object.keys(FULL) as Taken[]).flatMap((t) => Array(Math.max(0, FULL[t] - count[side][t])).fill(t) as Taken[]);
  const score = (side: 'w' | 'b') => (Object.keys(FULL) as Taken[]).reduce((s, t) => s + count[side][t] * VALUE[t], 0);
  return { w: missing('b'), b: missing('w'), lead: score('w') - score('b') };
}

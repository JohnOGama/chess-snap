import type { PieceCode } from './templates.js';

/** grid[0] is rank 8, grid[r][0] is the a-file. */
export type Grid = (PieceCode | null)[][];
export type Turn = 'w' | 'b';

export function placement(grid: Grid) {
  return grid
    .map((row) => {
      let out = '';
      let empty = 0;
      for (const piece of row) {
        if (!piece) {
          empty++;
          continue;
        }
        if (empty) out += empty;
        empty = 0;
        out += piece[0] === 'w' ? piece[1] : piece[1].toLowerCase();
      }
      return out + (empty || '');
    })
    .join('/');
}

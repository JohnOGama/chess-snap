import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CELL, extractShape, type Sampled, type Shape } from './square.js';

export type PieceCode = `${'w' | 'b'}${'P' | 'N' | 'B' | 'R' | 'Q' | 'K'}`;

export interface Template {
  piece: PieceCode;
  set: string;
  shape: Shape;
}

const ROOT = fileURLToPath(new URL('../../assets/pieces/', import.meta.url));
// lichess brown, lichess green, chess.com green
const BACKGROUNDS = ['#f0d9b5', '#b58863', '#779556', '#ebecd0', '#739552'];

/** Renders every piece of every set and runs it through the same pipeline as a screenshot. */
export async function loadTemplates(): Promise<Template[]> {
  const templates: Template[] = [];
  for (const set of await readdir(ROOT)) {
    for (const file of await readdir(join(ROOT, set))) {
      const match = /^([wb])([pnbrqk])\.(svg|png)$/i.exec(file);
      if (!match) continue;
      const piece = (match[1].toLowerCase() + match[2].toUpperCase()) as PieceCode;
      const art = await sharp(join(ROOT, set, file), { density: 300 })
        .resize(CELL, CELL)
        .png()
        .toBuffer();
      for (const background of BACKGROUNDS) {
        const rgb = await sharp({ create: { width: CELL, height: CELL, channels: 3, background } })
          .composite([{ input: art }])
          .removeAlpha()
          .raw()
          .toBuffer();
        const shape = extractShape(rgb);
        if (shape) templates.push({ piece, set, shape });
      }
    }
  }
  return templates;
}

function compare(a: Sampled, b: Sampled) {
  let both = 0, either = 0, shading = 0;
  for (let i = 0; i < a.mask.length; i++) {
    if (a.ignore[i] || (!a.mask[i] && !b.mask[i])) continue;
    either++;
    if (a.mask[i] && b.mask[i]) {
      both++;
      shading += 1 - Math.abs(a.gray[i] - b.gray[i]);
    }
  }
  return ((both + shading) / (either || 1)) * 0.5;
}

/** Similarity of two shapes, 0..1: outline overlap plus how alike the shading is. */
export function similarity(a: Shape, b: Shape) {
  const size = 1 - Math.min(1, Math.abs(a.height - b.height) * 2 + Math.abs(a.width - b.width));
  const fitted = compare(a.fitted, b.fitted) * 0.9 + size * 0.1;
  // Under an arrow the outline and size are unreliable, so compare in place.
  return a.obscured ? Math.max(fitted, compare(a.placed, b.placed)) : fitted;
}

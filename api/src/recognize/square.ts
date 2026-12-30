import { distance, medianColor, type Rgb } from './image.js';

export const CELL = 64;

export interface Sampled {
  /** SHAPE x SHAPE silhouette. */
  mask: Uint8Array;
  /** Brightness (0..1) of each silhouette pixel. */
  gray: Float32Array;
  /** Pixels hidden by an arrow, excluded from comparisons. */
  ignore: Uint8Array;
}

export interface Shape {
  fitted: Sampled;
  placed: Sampled;
  /** An arrow covers part of the piece. */
  obscured: boolean;
  width: number;
  height: number;
  area: number;
  light: number;
  dark: number;
}

export const SHAPE = 48;
/** How deep from the border a board frame or misaligned grid line can reach. */
const EDGE = 5;

/** Erases border lines that are solid across the square: frames and seams, never pieces. */
function clearFrame(mask: Uint8Array) {
  for (let depth = 0; depth < EDGE; depth++) {
    const far = CELL - 1 - depth;
    const lines = [
      (k: number) => depth * CELL + k,
      (k: number) => far * CELL + k,
      (k: number) => k * CELL + depth,
      (k: number) => k * CELL + far,
    ];
    for (const at of lines) {
      let filled = 0;
      for (let k = 0; k < CELL; k++) filled += mask[at(k)];
      if (filled > CELL * 0.85) for (let k = 0; k < CELL; k++) mask[at(k)] = 0;
    }
  }
}

const isArrowRed = ([r, g, b]: Rgb) => r > 165 && g < 90 && b < 90 && r - Math.max(g, b) > 95;
const luminance = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;

function morph(src: Uint8Array, keepIf: (count: number) => boolean) {
  const out = new Uint8Array(src.length);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < CELL && ny < CELL) count += src[ny * CELL + nx];
        }
      }
      out[y * CELL + x] = keepIf(count) ? 1 : 0;
    }
  }
  return out;
}

/** Fills everything that cannot be reached from the border without crossing `mask`. */
function fillHoles(mask: Uint8Array) {
  const outside = new Uint8Array(mask.length);
  const stack: number[] = [];
  const visit = (i: number) => {
    if (!outside[i] && !mask[i]) {
      outside[i] = 1;
      stack.push(i);
    }
  };
  for (let k = 0; k < CELL; k++) {
    visit(k);
    visit((CELL - 1) * CELL + k);
    visit(k * CELL);
    visit(k * CELL + CELL - 1);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % CELL;
    if (x > 0) visit(i - 1);
    if (x < CELL - 1) visit(i + 1);
    if (i >= CELL) visit(i - CELL);
    if (i < CELL * (CELL - 1)) visit(i + CELL);
  }
  return mask.map((_, i) => (outside[i] ? 0 : 1));
}

/** Keeps the biggest blob, dropping coordinate labels and leftover specks. */
function largestBlob(mask: Uint8Array) {
  const seen = new Uint8Array(mask.length);
  let best: number[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const blob = [start];
    seen[start] = 1;
    for (let head = 0; head < blob.length; head++) {
      const i = blob[head];
      const x = i % CELL;
      const next = [i - CELL, i + CELL, x > 0 ? i - 1 : -1, x < CELL - 1 ? i + 1 : -1];
      for (const n of next) {
        if (n >= 0 && n < mask.length && mask[n] && !seen[n]) {
          seen[n] = 1;
          blob.push(n);
        }
      }
    }
    if (blob.length > best.length) best = blob;
  }
  const out = new Uint8Array(mask.length);
  for (const i of best) out[i] = 1;
  return out;
}

/** Colour of the empty part of a square. */
export function squareBackground(rgb: Buffer): Rgb {
  const samples: Rgb[] = [];
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const edge = Math.min(x, y, CELL - 1 - x, CELL - 1 - y);
      if (edge < 4 || edge > 6) continue;
      const i = (y * CELL + x) * 3;
      const color: Rgb = [rgb[i], rgb[i + 1], rgb[i + 2]];
      if (!isArrowRed(color)) samples.push(color);
    }
  }
  return medianColor(samples);
}

/** Extracts the piece silhouette from a CELL x CELL RGB square, or null if it is empty. */
export function extractShape(rgb: Buffer): Shape | null {
  const background = squareBackground(rgb);
  const colors: Rgb[] = [];
  const red = new Uint8Array(CELL * CELL);
  for (let i = 0; i < CELL * CELL; i++) {
    colors.push([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]);
    red[i] = isArrowRed(colors[i]) ? 1 : 0;
  }
  const hidden = morph(red, (n) => n > 0);

  let foreground: Uint8Array = new Uint8Array(CELL * CELL);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const i = y * CELL + x;
      if (!hidden[i] && distance(colors[i], background) > 38) foreground[i] = 1;
    }
  }
  clearFrame(foreground);
  // Close 1px gaps, fill the inside, then remove thin lines (arrow fringes, grid seams).
  foreground = morph(morph(foreground, (n) => n > 0), (n) => n === 9);
  let solid = fillHoles(foreground);
  solid = morph(morph(solid, (n) => n === 9), (n) => n > 0);
  solid = largestBlob(solid);

  let minX = CELL, minY = CELL, maxX = -1, maxY = -1, area = 0;
  for (let i = 0; i < solid.length; i++) {
    if (!solid[i]) continue;
    const x = i % CELL;
    const y = (i / CELL) | 0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    area++;
  }
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  if (area < CELL * CELL * 0.09 || width < CELL * 0.28 || height < CELL * 0.4) return null;

  const sample = (left: number, top: number, side: number): Sampled => {
    const out: Sampled = {
      mask: new Uint8Array(SHAPE * SHAPE),
      gray: new Float32Array(SHAPE * SHAPE),
      ignore: new Uint8Array(SHAPE * SHAPE),
    };
    for (let y = 0; y < SHAPE; y++) {
      for (let x = 0; x < SHAPE; x++) {
        const sx = Math.floor(left + ((x + 0.5) * side) / SHAPE);
        const sy = Math.floor(top + ((y + 0.5) * side) / SHAPE);
        if (sx < 0 || sy < 0 || sx >= CELL || sy >= CELL) continue;
        const i = sy * CELL + sx;
        const o = y * SHAPE + x;
        out.ignore[o] = hidden[i];
        out.mask[o] = solid[i];
        if (solid[i]) out.gray[o] = luminance(colors[i]) / 255;
      }
    }
    return out;
  };
  const side = Math.max(width, height);
  // Two alignments: by the piece's own outline (handles other piece sizes), and by
  // the square (still correct when an arrow hides part of the outline).
  const fitted = sample(minX - (side - width) / 2, minY - (side - height) / 2, side);
  const placed = sample(0, 0, CELL);
  const nearArrow = morph(hidden, (n) => n > 0);
  const obscured = solid.some((v, i) => v === 1 && nearArrow[i] === 1);

  let light = 0, dark = 0, counted = 0;
  const inner = morph(morph(solid, (n) => n === 9), (n) => n === 9);
  for (let i = 0; i < inner.length; i++) {
    if (!inner[i] || hidden[i]) continue;
    counted++;
    if (luminance(colors[i]) > 190) light++;
    else if (luminance(colors[i]) < 105) dark++;
  }
  return {
    fitted,
    placed,
    obscured,
    width: width / CELL,
    height: height / CELL,
    area: area / (CELL * CELL),
    light: light / (counted || 1),
    dark: dark / (counted || 1),
  };
}

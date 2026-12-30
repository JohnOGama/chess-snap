import { distance, medianColor, pixel, type Raw, type Rgb } from './image.js';

export interface BoardRect {
  x: number;
  y: number;
  size: number;
}

/** How many rows/columns of pixels change sharply at each x (vertical lines) and y. */
function edgeProfiles(img: Raw) {
  const { width, height } = img;
  const cols = new Float64Array(width + 1);
  const rows = new Float64Array(height + 1);
  for (let y = 1; y < height; y++) {
    for (let x = 1; x < width; x++) {
      const c = pixel(img, x, y);
      if (distance(c, pixel(img, x - 1, y)) > 28) cols[x]++;
      if (distance(c, pixel(img, x, y - 1)) > 28) rows[y]++;
    }
  }
  return { cols, rows };
}

/** Best offsets for a grid of 8 squares of width `square` along one axis. */
function bestOffsets(profile: Float64Array, length: number, square: number, span: number) {
  const at = (p: number) => {
    const i = Math.round(p);
    return Math.max(profile[i - 1] ?? 0, profile[i] ?? 0, profile[i + 1] ?? 0) / span;
  };
  const found: { offset: number; score: number }[] = [];
  for (let offset = 0; offset + square * 8 <= length + 2; offset++) {
    const lines: number[] = [];
    for (let k = 1; k < 8; k++) lines.push(Math.min(1, at(offset + k * square)));
    lines.sort((a, b) => a - b);
    // Ignore the two weakest lines: pieces and arrows can hide part of one.
    const score = lines.slice(2).reduce((s, v) => s + v, 0) / 5;
    found.push({ offset, score });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, 4);
}

/** 0..1: how much the 64 cells look like an alternating two-colour board. */
export function checkerScore(img: Raw, rect: BoardRect) {
  const square = rect.size / 8;
  const groups: Rgb[][] = [[], []];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const samples: Rgb[] = [];
      for (const [fx, fy] of [[0.07, 0.5], [0.93, 0.5], [0.12, 0.12], [0.88, 0.88], [0.12, 0.88], [0.88, 0.12]]) {
        const x = Math.min(img.width - 1, Math.round(rect.x + (c + fx) * square));
        const y = Math.min(img.height - 1, Math.round(rect.y + (r + fy) * square));
        samples.push(pixel(img, x, y));
      }
      groups[(r + c) % 2].push(medianColor(samples));
    }
  }
  const [light, dark] = groups.map(medianColor);
  const contrast = distance(light, dark);
  if (contrast < 25) return 0;
  let fits = 0;
  groups.forEach((group, i) => {
    const own = i === 0 ? light : dark;
    for (const color of group) if (distance(color, own) < contrast * 0.45) fits++;
  });
  return fits / 64;
}

/** Nudges a rough match until the grid sits exactly on the edges between squares. */
function refine(cols: Float64Array, rows: Float64Array, rough: BoardRect): BoardRect {
  const square = rough.size / 8;
  const fit = (profile: Float64Array, start: number, s: number) => {
    let total = 0;
    for (let k = 1; k < 8; k++) total += profile[Math.round(start + k * s)] ?? 0;
    return total;
  };
  let best = { ...rough, total: -1 };
  for (let s = square - 1.5; s <= square + 1.5; s += 0.125) {
    const along = (profile: Float64Array, origin: number) => {
      let top = { offset: origin, total: -1 };
      for (let offset = Math.max(0, origin - 6); offset <= origin + 6; offset += 0.5) {
        const total = fit(profile, offset, s);
        if (total > top.total) top = { offset, total };
      }
      return top;
    };
    const x = along(cols, rough.x);
    const y = along(rows, rough.y);
    if (x.total + y.total > best.total) {
      best = { x: x.offset, y: y.offset, size: s * 8, total: x.total + y.total };
    }
  }
  return { x: Math.round(best.x), y: Math.round(best.y), size: Math.round(best.size) };
}

/** Finds the chessboard inside a screenshot. Returns null when nothing looks like one. */
export function detectBoard(img: Raw): (BoardRect & { confidence: number }) | null {
  const { cols, rows } = edgeProfiles(img);
  const maxSquare = Math.floor((Math.min(img.width, img.height) + 2) / 8);
  let best: (BoardRect & { confidence: number; rank: number }) | null = null;

  for (let square = maxSquare; square >= 16; square -= 0.25) {
    const span = square * 8;
    const xs = bestOffsets(cols, img.width, square, Math.min(span, img.height));
    const ys = bestOffsets(rows, img.height, square, Math.min(span, img.width));
    for (const x of xs) {
      for (const y of ys) {
        const lines = (x.score + y.score) / 2;
        if (lines < 0.25) continue;
        const rect = { x: x.offset, y: y.offset, size: span };
        const confidence = checkerScore(img, rect);
        // Prefer larger boards when two candidates look equally good.
        const rank = confidence ** 4 * lines * (1 + 0.25 * (square / maxSquare));
        if (!best || rank > best.rank) best = { ...rect, confidence, rank };
      }
    }
  }
  if (!best || best.confidence < 0.7) return null;
  return { ...refine(cols, rows, best), confidence: best.confidence };
}

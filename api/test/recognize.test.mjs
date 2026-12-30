import 'reflect-metadata';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { RecognizeService } from '../dist/recognize/recognize.service.js';

const EXPECTED = '7k/3Q1r1p/1pq2Pbp/2p5/8/1P6/1BP3P1/R5K1';
const service = new RecognizeService();
await service.onModuleInit();
const sample = await readFile(new URL('./sample.png', import.meta.url));

test('reads the sample screenshot', async () => {
  const result = await service.recognize(sample);
  assert.equal(result.placement, EXPECTED);
  assert.equal(result.turnGuess, 'b');
});

test('finds the board inside a larger, scaled screenshot', async () => {
  const board = await sharp(sample).resize(400, 400).png().toBuffer();
  const page = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#161512' } })
    .composite([{ input: board, left: 137, top: 83 }])
    .png()
    .toBuffer();
  assert.equal((await service.recognize(page)).placement, EXPECTED);
});

const NEO = new URL('../assets/pieces/chesscom-neo/', import.meta.url);
const haveNeo = await readFile(new URL('wK.png', NEO)).then(() => true, () => false);

/** A chess.com-style board: green squares, neo pieces, coordinates, yellow last-move squares. */
async function chesscomBoard(placement, moved, size = 67) {
  const light = '#ebecd0', dark = '#739552', hiLight = '#f5f682', hiDark = '#b9ca43';
  const parts = [];
  placement.split('/').forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { c += Number(ch); continue; }
      parts.push({ name: (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(), r, c: c++ });
    }
  });
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 8}" height="${size * 8}">`;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isLight = (r + c) % 2 === 0;
      const hi = moved.includes('abcdefgh'[c] + (8 - r));
      svg += `<rect x="${c * size}" y="${r * size}" width="${size}" height="${size}" fill="${hi ? (isLight ? hiLight : hiDark) : isLight ? light : dark}"/>`;
    }
    const text = r % 2 === 0 ? dark : light;
    svg += `<text x="3" y="${r * size + 14}" font-size="12" font-weight="bold" fill="${text}">${8 - r}</text>`;
    svg += `<text x="${r * size + size - 10}" y="${size * 8 - 4}" font-size="12" font-weight="bold" fill="${r % 2 ? dark : light}">${'abcdefgh'[r]}</text>`;
  }
  svg += '</svg>';
  const pieces = await Promise.all(
    parts.map(async ({ name, r, c }) => ({
      input: await sharp(await readFile(new URL(`${name}.png`, NEO))).resize(size, size).toBuffer(),
      left: c * size,
      top: r * size,
    })),
  );
  return sharp(Buffer.from(svg)).composite(pieces).png().toBuffer();
}

test('reads a chess.com-style screenshot', { skip: !haveNeo && 'run: npm run pieces -w api' }, async () => {
  const placement = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R2QKB1R';
  const result = await service.recognize(await chesscomBoard(placement, ['g1', 'f3']));
  assert.equal(result.placement, placement);
  assert.equal(result.turnGuess, 'b');
});

test('rejects an image without a board', async () => {
  const blank = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#888888' } })
    .png()
    .toBuffer();
  await assert.rejects(service.recognize(blank), /No chessboard/);
});

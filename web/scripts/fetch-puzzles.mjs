// Builds web/public/puzzles/<level>.json from the Lichess puzzle database (CC0).
// Run once: node web/scripts/fetch-puzzles.mjs. Streams the file and stops as soon as every level is full.
import { mkdir, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createZstdDecompress } from 'node:zlib';
import { createInterface } from 'node:readline';

const URL_ = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const PER_LEVEL = 200;
// Keep in sync with LEVELS in web/lib/puzzleLevels.ts.
const LEVELS = [
  ['pawn', 400, 1000],
  ['knight', 1000, 1400],
  ['bishop', 1400, 1800],
  ['rook', 1800, 2200],
  ['queen', 2200, 3000],
];

const out = Object.fromEntries(LEVELS.map(([name]) => [name, []]));
const full = () => LEVELS.every(([name]) => out[name].length >= PER_LEVEL);

const controller = new AbortController();
const res = await fetch(URL_, { signal: controller.signal });
if (!res.ok) throw new Error(`download failed: ${res.status}`);
const raw = Readable.fromWeb(res.body);
const unzip = raw.pipe(createZstdDecompress());
// Stopping early aborts the download; those errors are expected.
raw.on('error', () => {});
unzip.on('error', () => {});
const lines = createInterface({ input: unzip });

let seen = 0;
try {
  for await (const line of lines) {
    if (seen++ === 0) continue; // header
    const [id, fen, moves, rating, deviation, popularity, plays] = line.split(',');
    const r = Number(rating);
    // Well-tested, well-liked puzzles only.
    if (Number(deviation) > 90 || Number(popularity) < 90 || Number(plays) < 500) continue;
    const level = LEVELS.find(([, lo, hi]) => r >= lo && r < hi);
    if (!level || out[level[0]].length >= PER_LEVEL) continue;
    out[level[0]].push({ id, fen, moves, rating: r });
    if (full()) break;
  }
} finally {
  controller.abort();
}

const dir = new URL('../public/puzzles/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const [name] of LEVELS) {
  const list = out[name].sort((a, b) => a.rating - b.rating); // easiest first inside a level
  await writeFile(new URL(`${name}.json`, dir), JSON.stringify(list));
  console.log(`${name}: ${list.length} puzzles, ${list[0]?.rating}-${list.at(-1)?.rating}`);
}
console.log(`read ${seen} lines`);

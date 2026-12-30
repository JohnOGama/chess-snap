// Copies the Stockfish engine (lite, single-threaded) into public/ so the browser can load it as a Web Worker.
import { copyFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const bin = join(dirname(require.resolve('stockfish/package.json')), 'bin');
const out = new URL('../public/engine/', import.meta.url);
await mkdir(out, { recursive: true });
for (const file of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm', '../Copying.txt']) {
  await copyFile(join(bin, file), new URL(file.replace('../', ''), out));
}
console.log('Stockfish copied to web/public/engine');

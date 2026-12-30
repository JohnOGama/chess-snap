// Downloads chess.com's default "neo" pieces so chess.com screenshots read correctly.
// The artwork belongs to chess.com: it is fetched for local use and is not shipped with the repo.
import { mkdir, writeFile } from 'node:fs/promises';

const dir = new URL('../assets/pieces/chesscom-neo/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const color of 'wb') {
  for (const type of 'pnbrqk') {
    const url = `https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${color}${type}.png`;
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    await writeFile(new URL(`${color}${type.toUpperCase()}.png`, dir), Buffer.from(await response.arrayBuffer()));
  }
}
console.log('chess.com pieces saved to api/assets/pieces/chesscom-neo');

// Renders art.html to one PNG per artboard in ./out with headless Edge.
// Run: node render.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const EDGE = process.argv[2] ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BOARDS = { profile: [1080, 1080], cover: [1640, 624], 'post-1': [1080, 1080], 'post-2': [1080, 1080], 'post-3': [1080, 1080] };
const here = new URL('.', import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(new URL('out/', here), { recursive: true });

const port = 9530;
const b = spawn(EDGE, ['--headless=new', '--allow-file-access-from-files', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP ?? '/tmp'}/edge-fb-art`, 'about:blank']);
await sleep(2500);
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) waiting.get(m.id)?.(m.result); });
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Page.enable');

for (const [name, [w, h]] of Object.entries(BOARDS)) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${pathToFileURL(new URL('art.html', here).pathname.replace(/^\/(\w:)/, '$1'))}?b=${name}` });
  await sleep(1500);
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => 1)', awaitPromise: true });
  await sleep(300);
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  await writeFile(new URL(`out/chess-snap-${name}.png`, here), Buffer.from(shot.data, 'base64'));
  console.log('wrote', `out/chess-snap-${name}.png`);
}
b.kill();
process.exit(0);

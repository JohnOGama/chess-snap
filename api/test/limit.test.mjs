import 'reflect-metadata';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { boot } from './helpers.mjs';
import { FREE_SCREENSHOTS, UsageService } from '../dist/usage/usage.service.js';

const sample = await readFile(new URL('./sample.png', import.meta.url));
const blank = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#888' } }).png().toBuffer();

let api;
before(async () => (api = await boot()));
after(() => api.close());

/** One anonymous visitor: keeps the cs_anon cookie between requests. */
function visitor() {
  let cookie = '';
  const keep = (r) => {
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return r;
  };
  return {
    upload: async (png) => {
      const form = new FormData();
      form.append('image', new Blob([png], { type: 'image/png' }), 'board.png');
      return keep(await fetch(api.base + '/api/recognize', { method: 'POST', body: form, headers: { cookie } }));
    },
    me: async () => (await keep(await api.get('/api/me', { cookie }))).json(),
    /** The visitor's usage subject, from the signed cs_anon cookie (`cs_anon=<uuid>.<signature>`). */
    subject: () => `anon:${cookie.split('=')[1].split('.')[0]}`,
  };
}

test('the read after the daily cap is refused with 402', async () => {
  const v = visitor();
  await v.me();
  // Fill all but one of today's reads directly, so the test reads the board only twice.
  const usage = new UsageService();
  for (let i = 0; i < FREE_SCREENSHOTS - 1; i++) await usage.reserve(v.subject(), 'screenshot', false);
  assert.equal((await v.upload(sample)).status, 201);
  const r = await v.upload(sample);
  assert.equal(r.status, 402);
  const { code, feature, limit, used, resetsAt } = await r.json();
  assert.deepEqual({ code, feature, limit, used }, { code: 'limit', feature: 'screenshot', limit: FREE_SCREENSHOTS, used: FREE_SCREENSHOTS });
  assert.match(resetsAt, /T00:00:00\.000Z$/);
});

test('an image without a board does not use a read', async () => {
  const v = visitor();
  await v.me();
  assert.equal((await v.upload(blank)).status, 422);
  assert.equal((await v.me()).usage.screenshot, 0);
});

test('a request with no image does not use a read', async () => {
  const v = visitor();
  await v.me();
  const r = await fetch(api.base + '/api/recognize', { method: 'POST', body: new FormData() });
  assert.equal(r.status, 400);
  assert.equal((await v.me()).usage.screenshot, 0);
});

test('/api/stats counts every screenshot read, and only successful ones', async () => {
  const total = async () => (await (await api.get('/api/stats')).json()).screenshots;
  const before = await total();
  const v = visitor();
  assert.equal((await v.upload(sample)).status, 201);
  assert.equal((await v.upload(blank)).status, 422);
  assert.equal(await total(), before + 1);
});

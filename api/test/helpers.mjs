// Boots the real API on a random port. Polar, Google and Resend stay unset.
process.env.BETTER_AUTH_SECRET ??= 'test-secret-test-secret-test-secret';
process.env.ANON_COOKIE_SECRET ??= 'test-anon-secret';
process.env.BETTER_AUTH_URL ??= 'http://localhost:3000';

export async function boot() {
  const { createApp } = await import('../dist/server.js');
  const app = await createApp();
  await app.listen(0);
  const base = `http://localhost:${app.getHttpServer().address().port}`;
  const get = (path, headers = {}) => fetch(base + path, { headers });

  /** Asks for a sign-in link and returns it (dev mode prints it instead of emailing). */
  async function magicLink(email) {
    const log = console.log;
    let link;
    console.log = (msg, ...rest) => {
      const m = String(msg).match(/^Sign-in link for .*: (\S+)$/);
      if (m) link = m[1];
      else log(msg, ...rest);
    };
    try {
      const r = await fetch(base + '/api/auth/sign-in/magic-link', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ email, callbackURL: '/' }),
      });
      if (!r.ok) throw new Error(`magic link: ${r.status} ${await r.text()}`);
    } finally {
      console.log = log;
    }
    return link;
  }

  return { app, base, get, magicLink, close: () => app.close() };
}

/** One browser: keeps its cookies (anonymous id, then session) between requests. */
export function visitor(api) {
  const jar = new Map();
  const keep = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return r;
  };
  const cookie = () => [...jar].filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');
  /** `body` is sent as JSON. */
  const call = async (method, path, body) =>
    keep(
      await fetch(api.base + path, {
        method,
        headers: { cookie: cookie(), origin: 'http://localhost:3000', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'manual',
      }),
    );
  const json = async (method, path, body) => (await call(method, path, body)).json();
  /** Signs this browser in with a fresh magic link. */
  const signIn = async (email) => {
    const link = new URL(await api.magicLink(email));
    await call('GET', link.pathname + link.search);
    return (await json('GET', '/api/me')).user;
  };
  /** Sends a screenshot to /api/recognize as this browser. */
  const upload = async (png) => {
    const body = new FormData();
    body.append('image', new Blob([png], { type: 'image/png' }), 'board.png');
    return keep(await fetch(api.base + '/api/recognize', { method: 'POST', body, headers: { cookie: cookie() } }));
  };
  return { call, json, signIn, upload };
}

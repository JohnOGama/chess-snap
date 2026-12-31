# Architecture

- **Two apps, one origin.** The browser only talks to the web app on port 3000. `web/next.config.mjs` rewrites `/api/*` to the API (`API_URL`, default `http://localhost:3001`). Cookies (Better Auth session, `cs_anon`) are therefore first-party; never call the API host directly from the browser.
  - Anything that builds an absolute URL on the API side (redirects, Polar `successUrl`, portal `returnUrl`) must use `WEB_ORIGIN`, not the request host: behind the proxy the request host is the API's.
- **API boot** is `api/src/server.ts` `createApp()`; `main.ts` only listens. Tests call `createApp()` and listen on port 0.
  - Order: `setupDatabase()` (Better Auth migrations, then `migrate()` in `db.ts`), Nest with `bodyParser: false`, Better Auth mounted with `toNodeHandler(auth)` at `/api/auth/{*any}`, then `setGlobalPrefix('api')`.
  - `bodyParser: false` is required: Better Auth and Polar webhook signatures read the raw body. No Nest controller may use `@Body()` JSON; uploads use multer (`FileInterceptor`).
- **Database**: Postgres via `DATABASE_URL` (Neon in practice, `sslmode=verify-full`; Docker alternative in `docker-compose.yml`). One `pg.Pool` in `api/src/db.ts`, shared by Better Auth and our queries. The pool has an `'error'` listener so Neon closing idle connections never crashes the process.
  - Tables: Better Auth's `user`, `session`, `account`, `verification`; ours: `usage`, `streak`, `puzzle_solved`, `friendship`, `game`, `played` (history), plus `user.pro_until`, `pro_renews`, `friend_code`. Schema changes go in `migrate()` and must be idempotent (`IF NOT EXISTS`), it runs on every boot.
- **Env** is loaded with `node --env-file-if-exists=.env` (no dotenv). Every variable is listed in `api/.env.example`; add new ones there with a comment. `api/.env` is never committed or printed.
- **Client-only heavy work**: Stockfish runs in a Web Worker in the browser; the server never runs an engine. Sounds, confetti and the 3D puzzle trail (three.js) are generated in the browser; there are no audio, animation or 3D model assets.
- **Specs and plans** for larger work live in `docs/superpowers/specs` and `docs/superpowers/plans`.

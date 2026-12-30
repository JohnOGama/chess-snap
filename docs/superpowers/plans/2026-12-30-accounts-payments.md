# Accounts, Payments and Daily Limits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sign-in with Better Auth, Pro subscriptions through Polar, and a server-enforced daily limit of 3 screenshot reads for free users.

**Architecture:** Everything server-side lives in the existing NestJS API (`api/`), which already receives every `/api/*` request from the Next.js app. Better Auth is mounted as raw Express middleware at `/api/auth/*` with the Polar plugin; a Postgres `usage` table holds daily counts keyed by `user:<id>` or `anon:<id>`. The web app (`web/`) adds sign-in, account and pricing pages and shows limit and usage state from `GET /api/me`.

**Tech Stack:** Node.js 24, NestJS 12 on Express 5, better-auth 1.7.x, @polar-sh/better-auth 3.x, @polar-sh/sdk 1.9.x, pg 8.x, Postgres 17 (Docker for dev), Resend (HTTP API, no SDK), Next.js 16, node:test.

**Spec:** `docs/superpowers/specs/2026-12-30-accounts-payments-design.md`

## Global Constraints

- Node.js **24 or newer** (`@polar-sh/better-auth` declares `engines.node >=24`). Root `package.json` gets `"engines": { "node": ">=24" }`; README says "Needs Node.js 24 or newer".
- Free limits: `LIMITS = { screenshot: 3, analysis: 1, challenge: 5 }`. Only `screenshot` is enforced in this plan.
- Days are UTC. `resetsAt` is the next 00:00:00 UTC as an ISO string.
- Limit reached → HTTP **402** with body `{ code: 'limit', feature, limit, used, resetsAt }`.
- A read counts only when a board was read. Failures never count.
- Pro while `user.pro_until > now()`. Cancelled subscriptions keep Pro until period end.
- Prices shown in copy: **$4.99 / month**, **$29.99 / year**. Product IDs come from env, never hard-coded.
- Polar `server` is `sandbox` unless `POLAR_SERVER=production`.
- Anonymous cookie: `cs_anon`, http-only, `SameSite=Lax`, 400 days, value `<uuid>.<hmac-sha256 base64url>` signed with `ANON_COOKIE_SECRET`.
- The landing-page puzzle, playing, and editing never call a limited endpoint.
- No card data on our servers; checkout and portal are Polar-hosted.
- UI follows the existing style in `web/app/globals.css` (pills, `--soft` panels, 15px Geist). Copy is sentence case, plain verbs.
- The repo is not a git repository; "Checkpoint" steps mean: run the full suite (`npm test`) and confirm green before moving on.

## Review Focus

1. **Two uploads at the same time when 2 of 3 are used** → exactly one succeeds, the other gets 402 (atomic reserve). Test in Task 2.
2. **A read that fails after the reservation** (no board found, bad image) → the count goes back down. Test in Task 4.
3. **Polar webhook arrives before, after, or twice around the success redirect** → `pro_until` ends at the latest period end, never moves backwards from a stale event. Test in Task 3 (`setProUntil` takes the max unless the event is a revoke).
4. **Tampered or foreign `cs_anon` cookie** → treated as invalid; a new anonymous id is issued, never another visitor's counts. Test in Task 3.
5. **Page left open across UTC midnight** → the next read uses the new day's row; `resetsAt` always points to the coming midnight. Test in Task 2 (inject `now`).

---

### Task 1: Node 24, Postgres for dev, config

**Files:**
- Modify: `package.json` (root): add `"engines": { "node": ">=24" }`
- Create: `docker-compose.yml` — one service `db`: image `postgres:17`, port `5432:5432`, `POSTGRES_PASSWORD=chess`, `POSTGRES_DB=chess_snap`, named volume
- Create: `api/.env.example` — every variable from the spec's Config section, with dev defaults: `DATABASE_URL=postgres://postgres:chess@localhost:5432/chess_snap`, `TEST_DATABASE_URL=postgres://postgres:chess@localhost:5432/chess_snap_test`, `BETTER_AUTH_URL=http://localhost:3000`, `POLAR_SERVER=sandbox`, others empty
- Create: `api/src/db.ts`
- Modify: `api/package.json`: add deps `pg`, `better-auth@^1.7`, `@polar-sh/better-auth@^3`, `@polar-sh/sdk@^1.9`, `zod`; devDep `@types/pg`; `start`/`dev` load env with `node --env-file-if-exists=.env`
- Modify: `README.md` Run section: Node 24, `docker compose up -d db`, copy `api/.env.example` to `api/.env`

**Interfaces:**
- Produces: `pool: pg.Pool` (from `DATABASE_URL`, or `TEST_DATABASE_URL` when `NODE_ENV=test`); `migrate(): Promise<void>` that is idempotent and creates `usage(subject TEXT, day DATE, feature TEXT, count INT NOT NULL DEFAULT 0, PRIMARY KEY (subject, day, feature))` and adds `pro_until TIMESTAMPTZ` to `"user"` if missing (runs after Better Auth's migration, Task 3).

- [ ] **Step 1:** Install Node 24 (owner's machine: `winget install OpenJS.NodeJS` or nvm-windows), confirm `node -v` prints `v24.x`. Reinstall deps: `npm install`.
- [ ] **Step 2:** `docker compose up -d db`, then create the test DB: `docker compose exec db createdb -U postgres chess_snap_test`. Expected: no error.
- [ ] **Step 3:** Write `api/src/db.ts` with `pool` and `migrate()` (usage table part only; the `pro_until` column is added in Task 3 once the user table exists — guard with `ALTER TABLE IF EXISTS "user" ADD COLUMN IF NOT EXISTS pro_until TIMESTAMPTZ`).
- [ ] **Step 4:** Checkpoint: `npm test` still shows 4 passing API tests and the puzzle check.

### Task 2: Usage counter

**Files:**
- Create: `api/src/usage/usage.service.ts`
- Test: `api/test/usage.test.mjs`
- Modify: `api/package.json` `test` script runs both test files with `NODE_ENV=test`

**Interfaces:**
- Consumes: `pool`, `migrate` (Task 1).
- Produces:
  - `export const LIMITS = { screenshot: 3, analysis: 1, challenge: 5 } as const; export type Feature = keyof typeof LIMITS;`
  - `export interface Reservation { ok: boolean; used: number; limit: number; resetsAt: string }`
  - `@Injectable() class UsageService` with
    - `reserve(subject: string, feature: Feature, pro: boolean, now = new Date()): Promise<Reservation>` — Pro: always `ok`, still counts. Free: one statement, insert-or-increment only while `count < limit`, `ok=false` when no row was changed.
    - `release(subject: string, feature: Feature, now = new Date()): Promise<void>` — decrement today's row, not below 0.
    - `today(subject: string, now = new Date()): Promise<Record<Feature, number>>`
    - `merge(from: string, to: string, now = new Date()): Promise<void>` — per feature, `to` gets `GREATEST(to, from)`; `from`'s rows for today are deleted.
    - `export function resetsAt(now: Date): string` — next UTC midnight.

- [ ] **Step 1: Write the failing tests** (`api/test/usage.test.mjs`, each test uses a fresh random subject; `before` runs `migrate()`):

```js
test('allows 3 screenshots then refuses', async () => {
  for (let i = 1; i <= 3; i++) assert.deepEqual((await usage.reserve(s, 'screenshot', false)).ok, true);
  const r = await usage.reserve(s, 'screenshot', false);
  assert.equal(r.ok, false); assert.equal(r.used, 3); assert.equal(r.limit, 3);
});
test('release gives a read back', async () => { /* reserve x3, release, reserve → ok */ });
test('two reserves at 2 of 3: exactly one wins', async () => {
  /* reserve x2, then Promise.all([reserve, reserve]) → [true,false] in some order */
});
test('pro is never refused', async () => { /* reserve x5 with pro=true → all ok */ });
test('new UTC day starts at 0', async () => {
  const day1 = new Date('2026-12-30T23:59:00Z'), day2 = new Date('2026-12-31T00:01:00Z');
  /* reserve x3 at day1; reserve at day2 → ok, used 1 */
  assert.equal(resetsAt(day1), '2026-12-31T00:00:00.000Z');
});
test('merge keeps the larger count and clears the anon row', async () => {
  /* anon used 2, user used 1 → merge → today(user).screenshot === 2, today(anon).screenshot === 0 */
});
```

- [ ] **Step 2:** Run `npm test -w api`. Expected: FAIL, `Cannot find module '../dist/usage/usage.service.js'`.
- [ ] **Step 3:** Implement `UsageService` and `resetsAt` as specified above.
- [ ] **Step 4:** Run `npm test -w api`. Expected: all usage tests and the 4 recognition tests PASS.
- [ ] **Step 5:** Checkpoint.

### Task 3: Better Auth, Polar, subjects and `/api/me`

**Files:**
- Create: `api/src/auth/auth.ts` — the Better Auth instance
- Create: `api/src/auth/email.ts` — `sendMagicLink(email: string, url: string): Promise<void>` via `fetch('https://api.resend.com/emails')` with `RESEND_API_KEY`, `EMAIL_FROM`; in dev with no key, `console.log` the link instead
- Create: `api/src/account/pro.ts`
- Create: `api/src/account/subject.ts`
- Create: `api/src/account/me.controller.ts`
- Modify: `api/src/main.ts`, `api/src/app.module.ts`
- Test: `api/test/account.test.mjs`

**Interfaces:**
- Consumes: `pool`, `migrate`, `UsageService`, `LIMITS`, `resetsAt`.
- Produces:
  - `export const auth` — `betterAuth({ database: pool, baseURL: BETTER_AUTH_URL, basePath: '/api/auth', secret: BETTER_AUTH_SECRET, socialProviders: { google }, plugins: [magicLink({ sendMagicLink }), polar({ client: new Polar({ accessToken, server }), createCustomerOnSignUp: true, use: [checkout({ products: [{ productId: POLAR_PRODUCT_MONTHLY_ID, slug: 'pro-monthly' }, { productId: POLAR_PRODUCT_YEARLY_ID, slug: 'pro-yearly' }], successUrl: '/account?checkout=success', authenticatedUsersOnly: true }), portal(), webhooks({ secret: POLAR_WEBHOOK_SECRET, onCustomerStateChanged })] })] })`. Follow the installed plugin version's README for exact option names.
  - `setProUntil(userId: string, until: Date | null, revoke = false): Promise<void>` — `revoke` sets the value as given; otherwise `pro_until = GREATEST(pro_until, until)`.
  - `syncPro(userId: string): Promise<void>` — reads Polar customer state by external id (= user id), takes the latest `currentPeriodEnd` of active subscriptions, calls `setProUntil(userId, latest | null, true)`.
  - `onCustomerStateChanged` maps the payload the same way (no active subscription → `setProUntil(id, null, true)`).
  - `resolveSubject(req: Request, res: Response): Promise<{ subject: string; user: { id: string; email: string; name: string } | null; pro: boolean; proUntil: string | null }>` — session via `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`; signed user + valid anon cookie → `usage.merge(anon, user)` and clear the cookie; no user and no valid cookie → issue a new one.
  - `GET /api/me[?sync=1]` → `{ user, pro, proUntil, usage: Record<Feature, number>, limits: LIMITS, resetsAt }`; `sync=1` with a user runs `syncPro` first.
  - `main.ts`: `NestFactory.create(AppModule, { bodyParser: false })`; mount `toNodeHandler(auth)` on the Express instance at `/api/auth/{*any}` before `app.listen`; run `migrate()` after Better Auth's schema is applied (`npx @better-auth/cli migrate` in the README setup, or `auth.$context` migrations at boot — pick one and document it).

- [ ] **Step 1: Write the failing tests** (`api/test/account.test.mjs`, app booted on a random port with Polar and Google env unset):

```js
test('GET /api/auth/ok answers', async () => assert.equal((await get('/api/auth/ok')).status, 200));
test('first /api/me sets a signed cs_anon cookie and reports free usage', async () => {
  const r = await get('/api/me');
  assert.match(r.headers.get('set-cookie'), /cs_anon=[\w-]+\.[\w-]+; .*HttpOnly/i);
  const body = await r.json();
  assert.equal(body.user, null); assert.equal(body.pro, false);
  assert.deepEqual(body.limits, { screenshot: 3, analysis: 1, challenge: 5 });
});
test('a tampered cs_anon is replaced, not trusted', async () => {
  const r = await get('/api/me', { cookie: 'cs_anon=someone-else.badsig' });
  assert.doesNotMatch(r.headers.get('set-cookie'), /someone-else/);
});
test('setProUntil never moves backwards unless revoked', async () => {
  /* insert a user row; set 2027-02-01; set 2027-01-01 → still 2027-02-01; revoke null → null */
});
```

- [ ] **Step 2:** Run `npm test -w api`. Expected: FAIL (no auth routes, no `/api/me`).
- [ ] **Step 3:** Implement the files above.
- [ ] **Step 4:** Run `npm test -w api`. Expected: PASS.
- [ ] **Step 5:** Manual: with a Polar **sandbox** token and products in `api/.env`, sign up by email link (link printed in the API log), then `GET /api/me` shows the user. Checkpoint.

### Task 4: Enforce the screenshot limit

**Files:**
- Modify: `api/src/recognize/recognize.controller.ts`
- Test: `api/test/limit.test.mjs`

**Interfaces:**
- Consumes: `resolveSubject`, `UsageService.reserve/release`.
- Produces: `POST /api/recognize` behaviour: `reserve` before reading; not ok → throw `HttpException({ code: 'limit', feature: 'screenshot', limit, used, resetsAt }, 402)`; any error during reading → `release` then rethrow.

- [ ] **Step 1: Write the failing tests** (one anonymous cookie jar per test, `test/sample.png` as the image, a 400×400 grey PNG as the no-board image):

```js
test('4th read in a day is refused with 402', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await upload(sample)).status, 201);
  const r = await upload(sample);
  assert.equal(r.status, 402);
  assert.deepEqual(pick(await r.json(), ['code', 'feature', 'limit', 'used']), { code: 'limit', feature: 'screenshot', limit: 3, used: 3 });
});
test('an image without a board does not use a read', async () => {
  assert.equal((await upload(blank)).status, 400);
  assert.equal((await me()).usage.screenshot, 0);
});
```

- [ ] **Step 2:** Run `npm test -w api`. Expected: FAIL (4th read returns 201).
- [ ] **Step 3:** Implement the controller change.
- [ ] **Step 4:** Run `npm test -w api`. Expected: PASS, including the original recognition tests.
- [ ] **Step 5:** Checkpoint.

### Task 5: Web: account state, sign-in, account and pricing pages

**Files:**
- Create: `web/lib/auth-client.ts` — `createAuthClient({ plugins: [magicLinkClient(), polarClient()] })` from `better-auth/react`
- Create: `web/lib/useMe.ts` — `useMe(): { me: Me | null; refresh(): Promise<void> }` fetching `/api/me`; `type Me` matches Task 3's response
- Create: `web/components/AccountMenu.tsx` — "Sign in" link, or initial + menu (Account, Sign out), "Pro" chip for Pro users
- Create: `web/app/signin/page.tsx` — "Continue with Google" pill (`authClient.signIn.social({ provider: 'google', callbackURL })`), email field + "Email me a sign-in link" (`authClient.signIn.magicLink`), confirmation text "Check your email for a sign-in link."
- Create: `web/app/pricing/page.tsx` — Free vs Pro, monthly/yearly toggle, "Go Pro" (`authClient.checkout({ slug })`; signed out → `/signin?next=/pricing`)
- Create: `web/app/account/page.tsx` — email, plan, renewal date, today's usage, "Manage subscription" (`authClient.customer.portal()`), devices list with "Sign out" per session and "Sign out everywhere else" (`listSessions`, `revokeSession`, `revokeOtherSessions`); on `?checkout=success` calls `/api/me?sync=1` and shows "You're on Pro."
- Modify: `web/app/page.tsx`, `web/components/ChessSnap.tsx`, `web/app/sounds/page.tsx`, `web/app/licenses/page.tsx` — add `<AccountMenu />` to each nav
- Modify: `web/app/globals.css` — styles for the new pages in the existing idiom

**Interfaces:**
- Consumes: `/api/me`, `/api/auth/*` (Task 3).
- Produces: `useMe`, `Me`, `AccountMenu` for Task 6.

- [ ] **Step 1:** Implement the files. `npx tsc --noEmit -p web` passes.
- [ ] **Step 2:** `npm run build -w web`. Expected: routes `/signin`, `/pricing`, `/account` listed, no errors.
- [ ] **Step 3:** Manual in the browser against sandbox: sign in by email link, see the initial in the nav, open `/pricing`, buy yearly with Polar's test card, land on `/account` showing Pro and the renewal date, open the portal, sign out everywhere else from a second browser. Checkpoint.

### Task 6: Web: limits in the app, landing copy

**Files:**
- Create: `web/components/LimitCard.tsx`
- Modify: `web/components/ChessSnap.tsx`, `web/components/Uploader.tsx`, `web/app/page.tsx`, `web/app/landing.css`

**Interfaces:**
- Consumes: `useMe`, the 402 body from Task 4.
- Produces: user-visible limit behaviour; nothing later depends on it.

- [ ] **Step 1:** In `ChessSnap.read`, a 402 response renders `<LimitCard feature limit resetsAt />` instead of the error line: "You've used your 3 free screenshots today. They reset in {h} h. Go Pro for unlimited." with "Go Pro" (→ `/pricing`) and, when signed out, "Sign in". After every read, call `refresh()`.
- [ ] **Step 2:** Under the upload box for free users: "{left} of 3 free reads left today". Pro users see nothing.
- [ ] **Step 3:** Landing copy: the "Free" chips become "Free to start"; the closing panel says "Free to start. 3 screenshots a day, unlimited with Pro for $4.99 a month." with "See pricing" (→ `/pricing`); "Free for everyone…" line becomes "No install. Start free, no account needed." Check the hero puzzle still makes no `/api` calls (DevTools Network).
- [ ] **Step 4:** `npm run build -w web` and `npm test` pass. Manual: as an anonymous visitor read 3 examples, the 4th shows the card; sign in, the count carries over; buy Pro, the 5th read works.
- [ ] **Step 5:** README: setup tasks for the owner (Polar sandbox/live products and webhook URL `<site>/api/auth/polar/webhooks` or the path the installed plugin documents, Google OAuth client, Resend domain, payout account, terms/privacy/refund pages). Checkpoint.

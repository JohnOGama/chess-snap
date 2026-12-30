# Accounts, payments and daily limits — design

Date: 2026-12-30
Status: approved 2026-12-30

## Why

Chess Snap is free today. The owner wants it to earn money with a free tier and a paid
"Pro" plan. Screenshot reading is the first feature behind the limit; game analysis and
challenges are built next (separate projects) and use the same limit system.

## What the user gets

- **Free, no account needed:** 3 screenshot reads a day (later also 1 game analysis and
  5 challenges a day). Counts reset at midnight UTC.
- **Pro:** unlimited everything. **$4.99 a month or $29.99 a year** (owner's call to change).
- **Sign in** with Google or a one-time email link. No passwords.
- When a free user hits a limit, they see why, when it resets, and a "Go Pro" button.
- Pro users manage or cancel their subscription in Polar's customer portal.

## Goals

- Pay with Polar (merchant of record: it handles tax, refunds, chargebacks).
- Accounts with Better Auth, running inside the existing NestJS API.
- One generic daily-usage counter, keyed by feature name, so analysis and challenges plug in
  with one line each.
- Limits are enforced on the server for anything the server does (screenshot reads).

## Non-goals (this project)

- Game analysis and challenges themselves.
- Team or family plans, coupons, free trials, one-time lifetime purchase.
- Running Stockfish on the server.
- An admin dashboard (Polar's dashboard covers sales; the database covers users).
- Polar licence keys (considered and dropped: accounts give the same protection plus
  sign-out-everywhere and cross-device Pro).

## Future projects this must support

Game analysis and challenges (they call the same usage counter), and live 1v1 games by
shared link (games and players hang off the same `user` table and database).

## Anti-goals (would make this a failure even if it works)

- A paying user is shown as free, even briefly after paying.
- A free user loses a read to a failed or unreadable screenshot.
- The landing-page puzzle, playing a read position, or editing a position count against
  the limit or need an account.
- Card details touch our servers.
- Prices or limits that the page doesn't state plainly before checkout.

## Constraints

- `@polar-sh/better-auth` needs **Better Auth 1.7+ and Node.js 24+**. This machine has Node
  22.14, so Node is upgraded first and the README changes to "Node 24 or newer".
- The plugin's options differ between versions (for example the webhook path). Follow the
  docs for the installed version.
- The web app forwards every `/api/*` request to the API (`web/next.config.mjs`), so the API
  owns all `/api` routes, auth included. Same origin, so session cookies work without CORS
  changes in dev.
- The API is an ES module NestJS app (`api/package.json` has `"type": "module"`).
- No database exists yet.

## Approaches considered

1. **Polar licence key, no accounts.** Least code, but clunky, keys are shareable, and free
   counts still need storage.
2. **Own sign-in with Better Auth + Postgres + Polar plugin.** Standard UX, plan follows the
   user across devices, no extra service fees; most to build. **Chosen by the owner.**
3. **Hosted auth (Clerk/Supabase) + Polar.** Fast, but another bill and users live in a
   third party.

## How it works

### Pieces

| Piece | Choice |
| --- | --- |
| Sign-in | Better Auth: Google OAuth + magic link plugin |
| Payments | `@polar-sh/better-auth`: checkout, portal, webhooks |
| Database | Postgres, via `DATABASE_URL`; Better Auth's own tables plus ours |
| Email | Resend, for magic links |
| Where | NestJS API; the web app only calls `/api/...` |

### Data

Better Auth creates `user`, `session`, `account`, `verification`. We add:

- `user.pro_until` (timestamp, null = free). Set from Polar subscription events; Pro while
  `pro_until > now()`.
- `usage(subject TEXT, day DATE, feature TEXT, count INT, PRIMARY KEY (subject, day, feature))`.
  `subject` is `user:<id>` when signed in, else `anon:<id>` from a long-lived, signed,
  http-only `cs_anon` cookie the API sets on first visit. Increment is one atomic upsert.

When an anonymous visitor signs in, their counts for today carry over (the larger of the two
counts per feature), so signing in never resets a limit.

### Limits

One table in code, e.g. `LIMITS = { screenshot: 3, analysis: 1, challenge: 5 }`.

- `usage.check(subject, feature)` before the work; `usage.add(...)` only after it succeeds.
- `POST /api/recognize`: check first; over the limit → **HTTP 402** with
  `{ code: 'limit', feature, limit, resetsAt }`. Count only when a board was read
  (the "No chessboard" error and bad uploads don't count; re-reading a cropped area after a
  failure is free because the failure didn't count).
- `GET /api/me` → `{ user | null, pro: boolean, proUntil, usage: {...}, limits: {...} }`
  for the UI.

### Payments flow

1. "Go Pro" → sign in if needed → plugin checkout with product slug `pro-monthly` or
   `pro-yearly` → Polar's hosted checkout.
2. Polar redirects to `/account?checkout=success`. That page calls `/api/me`; the API asks
   Polar for the customer's state once and updates `pro_until` immediately, so Pro is active
   without waiting for the webhook (anti-goal 1).
3. Webhooks (subscription created/updated/canceled/revoked) keep `pro_until` correct after
   that. A cancelled subscription stays Pro until the period ends.
4. "Manage subscription" on `/account` → plugin's customer portal.

The plugin creates the Polar customer at sign-up (`createCustomerOnSignUp`).

### Web app

- **Nav:** "Sign in" link, or the user's initial with a menu (Account, Sign out). Pro users
  get a small "Pro" chip.
- **`/signin`:** "Continue with Google" pill, an email field + "Email me a sign-in link".
- **`/pricing`:** Free vs Pro table (same numbers as `LIMITS`), monthly/yearly toggle,
  "Go Pro" buttons.
- **`/account`:** email, plan, renewal date, today's usage, Manage subscription, and a list of
  signed-in devices with "Sign out" on each and "Sign out everywhere else" (Better Auth's
  session list and revoke).
- **Limit reached (in `/try`):** in place of the error line, a card: "You've used your 3 free
  screenshots today. They reset in 7 h. Go Pro for unlimited." with Go Pro and Sign in.
- **Usage hint:** under the upload box for free users: "2 of 3 free reads left today".
- **Landing page copy:** "Free, and it stays free" and the "Free" chips change to
  "Free to start" / "3 screenshots a day free, unlimited with Pro", linking to `/pricing`.
- Same visual style as the rest of the site (white, pills, grey panels).

### Config (env, documented in README; `.env*` is already gitignored)

`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `POLAR_ACCESS_TOKEN`,
`POLAR_WEBHOOK_SECRET`, `POLAR_SERVER` (`sandbox` in dev, `production` live),
`POLAR_PRODUCT_MONTHLY_ID`, `POLAR_PRODUCT_YEARLY_ID`, `ANON_COOKIE_SECRET`.

Dev uses Polar **sandbox** (test cards, no real money) and a local Postgres
(a `docker-compose.yml` with one Postgres service, or any `DATABASE_URL`).

### Owner's setup tasks (cannot be done by code)

- Polar account (sandbox and live), two products, an access token, a webhook to
  `<site>/api/auth/polar/webhooks` (exact path per installed plugin version).
- Google Cloud OAuth client with the callback URL.
- Resend: verify the sending domain.
- Polar payout account (bank in the owner's country).
- Before going live: terms, privacy and refund pages (Polar and Google both expect them).

## Testing

- One small test for the usage logic: under limit, at limit, counted only on success,
  anonymous→user merge, Pro bypass.
- Existing tests (`npm test`) keep passing.
- Manual run through sandbox: sign in, read 3 screenshots, hit the limit, buy Pro with a
  test card, read a 4th, cancel in the portal.

## Left to the builder

- Database access style (Better Auth's built-in Kysely/pg adapter, plain `pg` for `usage`).
- How Better Auth's handler is mounted in Nest (it needs the raw body, before Nest's JSON
  parser).
- Exact file layout inside `api/src` and `web/components`.

## Calls made without the owner (check these)

- Prices $4.99/month, $29.99/year.
- Reset at midnight UTC, not the user's local midnight.
- HTTP 402 for "limit reached".
- Anonymous counts carry over on sign-in.
- Postgres (not SQLite), Resend for email, Google + email link as sign-in methods.

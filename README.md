# Chess Snap

Upload, drop or paste a chessboard screenshot and get a board you can play.

- `api/` NestJS: finds the board in the image and reads the pieces (no AI service or API key)
- `web/` Next.js: check and fix the position, then play it with legal moves

## Run

Needs Node.js 24 or newer and a Postgres database (we use [Neon](https://neon.tech)).

1. Copy `api/.env.example` to `api/.env` and fill in `DATABASE_URL` with your Neon connection string (change `sslmode=require` to `sslmode=verify-full`). Generate `BETTER_AUTH_SECRET` and `ANON_COOKIE_SECRET` with `openssl rand -base64 32`.
   Prefer a local database? Run `npm run db:up` (needs Docker), then in `api/.env` comment out the Neon `DATABASE_URL` line and uncomment the Docker one. `npm run db:down` stops it; data is kept in a Docker volume.
2. Run:

```bash
npm install
npm run dev
```

The API creates its tables on start. With no `RESEND_API_KEY`, sign-in links are printed in the API log.

Open http://localhost:3000 (the API runs on port 3001).

`npm test` checks the reader against `api/test/sample.png`, plus accounts and limits. Tests use `TEST_DATABASE_URL` if set, otherwise they start a throwaway local Postgres; they never touch `DATABASE_URL`.

## What it reads well

- Straight, 2D screenshots with the whole board visible
- lichess and chess.com screenshots (default green board and neo pieces)
- Common piece styles (cburnett, merida, chessnut, and the four-point queen in the sample)
- Highlighted squares and red arrows

Photos of a real board, 3D boards and unusual piece styles will not read reliably.
Outlined squares in the editor are ones to double-check, and anything can be fixed by hand.
If the board is not found, drag a box around it and read it again.

To support another piece style, add a folder under `api/assets/pieces/` with SVGs named
`wK.svg`, `bP.svg` and so on (PNG works too), then restart the API.

## Limits

- A screenshot does not show castling or en passant history. Castling is allowed when the
  king and rook are on their starting squares; en passant is not.
- Who moves next is guessed from the last-move highlight. Check it before playing.
- The computer opponent is Stockfish (lite, single-threaded WebAssembly build). It runs in the
  browser: no AI service, no API key, no server cost. `npm install` copies it to
  `web/public/engine/`.

## Accounts and Pro (setup before launch)

Free visitors get 3 screenshot reads a day (UTC). Pro is unlimited: ₱319 a month or ₱1,919 a year, sold through [Polar](https://polar.sh), which handles payment, tax and receipts. Everything lives in the API: Better Auth at `/api/auth/*`, the daily count in Postgres.

To do, once:

1. **Neon**: create a project, put its connection string in `DATABASE_URL` (keep `?sslmode=verify-full`). Tables are created when the API starts.
2. **Polar sandbox** (sandbox.polar.sh): create two recurring products, *Pro monthly* (₱319) and *Pro yearly* (₱1,919), priced in PHP with PHP as the organization's default currency, so checkout charges what the pricing page shows. Put their IDs in `POLAR_PRODUCT_MONTHLY_ID` / `POLAR_PRODUCT_YEARLY_ID`, an organization access token in `POLAR_ACCESS_TOKEN`, and add a webhook to `https://<your-site>/api/auth/polar/webhooks` (format *Raw*, at least the `customer.state_changed` event); its secret goes in `POLAR_WEBHOOK_SECRET`. Buy with Polar's test card to check the flow. For local webhooks use a tunnel; without one, the account page still syncs Pro right after checkout.
3. **Polar live**: repeat on polar.sh, set `POLAR_SERVER=production`, connect a payout account.
4. **Google sign-in**: Google Cloud Console → OAuth client (Web). Authorised redirect URI: `https://<your-site>/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google` for dev). Fill `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
5. **Email links**: verify your domain in [Resend](https://resend.com), set `RESEND_API_KEY` and `EMAIL_FROM`.
6. **Production env**: `BETTER_AUTH_URL` and `WEB_ORIGIN` = your site's URL; fresh random `BETTER_AUTH_SECRET` and `ANON_COOKIE_SECRET` (changing the anon secret resets anonymous counts, nothing else).
7. **Pages Polar requires**: terms, privacy and refund policy, linked from the footer.

## Licences

The site lists every third-party licence at `/licenses`, linked from both footers, and serves
Stockfish's licence text at `/engine/Copying.txt`.

Stockfish is GPLv3. Serving it to browsers distributes it, so the site must offer its source
(link to https://github.com/nmrugg/stockfish.js) and anything combined with it must be
GPL-compatible.

### Piece artwork

| Set | Author | Licence |
| --- | --- | --- |
| cburnett | Colin M.L. Burnett | GPLv2+ |
| merida | Armando Hernandez Marroquin | GPLv2+ |
| chessnut | Alexis Luengas | Apache 2.0 |

Copied from [lichess](https://github.com/lichess-org/lila).

chess.com's neo pieces belong to chess.com. `npm install` downloads them into
`api/assets/pieces/chesscom-neo/` for local use (re-run with `npm run pieces -w api`); they are
gitignored and never shipped. The green-board example (`web/public/examples/green.png`) is drawn
with the Chessnut pieces instead.

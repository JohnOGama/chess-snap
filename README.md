# Chess Snap

Saw a chess puzzle on Facebook? Screenshot it, drop or paste it on the board, and see the winning moves.

One page, free to start:

- **Snap a puzzle**: upload, drop or Ctrl+V a screenshot. A clean read opens the board at once, with **Show the answer** ("Mate in 2" and every move) or play it out against the computer. Unsure squares open the editor first.
- **vs Computer**: a full game from the starting position, four strengths, move ratings and a game report.
- **Play puzzles**: 1,000 puzzles from the Lichess database in five levels, Pawn to Queen, on a 3D trail.

No account is needed. Signing in (an email link) saves your progress on every device and starts a 14-day trial of everything; after it, a one-time ₱99 unlock keeps it.

- `api/` NestJS: finds the board in the image and reads the pieces with plain image processing (no outside service or API key), plus accounts, daily caps and progress.
- `web/` Next.js: the page, the editor, the game and the puzzles. Stockfish runs in the browser.

## Run

Needs Node.js 24 or newer and a Postgres database (we use [Neon](https://neon.tech)).

1. Copy `api/.env.example` to `api/.env` and fill in `DATABASE_URL` with your Neon connection string (change `sslmode=require` to `sslmode=verify-full`). Generate `BETTER_AUTH_SECRET` and `ANON_COOKIE_SECRET` with `openssl rand -base64 32`.
   Prefer a local database? Run `npm run db:up` (needs Docker), then in `api/.env` comment out the Neon `DATABASE_URL` line and uncomment the Docker one. `npm run db:down` stops it; data is kept in a Docker volume.
2. Run:

```bash
npm install
npm run dev
```

Open http://localhost:3000 (the API runs on port 3001). The API creates its tables on start. With no `RESEND_API_KEY`, sign-in links are printed in the API log.

`npm test` runs the API tests (board reading, accounts, caps, streak and stats, history) and the web checks (puzzles, move ratings). Tests use `TEST_DATABASE_URL` if set, otherwise they start a throwaway local Postgres; they never touch `DATABASE_URL`.

`npm run build -w web` makes the production build. `API_URL` must be set at build time (the web app proxies `/api/*` to it).

## Free, trial and unlock

vs Computer and Create a puzzle are free. Signed out: 3 screenshots and 5 puzzles a day (`FREE_SCREENSHOTS`, `FREE_PUZZLES`), no profile. An account's first 14 days (`TRIAL_DAYS`): 30 screenshots and 100 puzzles a day (`LIMITS` in `api/src/usage/usage.service.ts`) and the profile. After that it is back to the signed-out amounts unless the account paid the one-time ₱99 unlock, which is never refused. Visitors who are not signed in are counted by a signed cookie; signing in moves their progress to the account.

To show the tip link, put its address (Ko-fi, Buy Me a Coffee, a GCash page…) in `support` in `web/lib/site.ts`. Empty hides it.

The unlock is a one-time Polar product priced ₱99 (PHP as the organization's default currency). Put its ID in `POLAR_PRODUCT_LIFETIME_ID`, and turn on the `order.paid`, `order.refunded` and `customer.state_changed` webhooks to `https://<your-site>/api/auth/polar/webhooks`. Without `POLAR_ACCESS_TOKEN` there is no checkout, and the trial and free limits still apply.

## Setup before launch

1. **Neon**: create a project, put its connection string in `DATABASE_URL` (keep `?sslmode=verify-full`).
2. **Google sign-in**: Google Cloud Console → OAuth client (Web). Authorised redirect URI: `https://<your-site>/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google` for dev). Fill `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
3. **Email links**: verify your domain in [Resend](https://resend.com), set `RESEND_API_KEY` and `EMAIL_FROM`.
4. **Production env**: `BETTER_AUTH_URL` and `WEB_ORIGIN` = your site's URL; fresh random `BETTER_AUTH_SECRET` and `ANON_COOKIE_SECRET` (changing the anon secret resets anonymous counts, nothing else).
5. **Site details**: operator name, contact email and the tip link in `web/lib/site.ts`. They appear on the terms and privacy pages and in the footer ("Request a feature" emails the contact).

## What it reads well

- Straight, 2D screenshots with the whole board visible
- Facebook posts, lichess and chess.com screenshots (default green board and neo pieces)
- Common piece styles (cburnett, merida, chessnut, and the four-point queen in the sample)
- Highlighted squares and red arrows

Photos of a real board, 3D boards and unusual piece styles will not read reliably.
Outlined squares in the editor are ones to double-check, and anything can be fixed by hand.
If the board is not found, drag a box around it and read it again.

To support another piece style, add a folder under `api/assets/pieces/` with SVGs named
`wK.svg`, `bP.svg` and so on (PNG works too), then restart the API.

## Known limits

- A screenshot does not show castling or en passant history. Castling is allowed when the
  king and rook are on their starting squares; en passant is not.
- Who moves next is guessed from the last-move highlight. Check it if the answer looks wrong.
- The computer is Stockfish (lite, single-threaded WebAssembly build). It runs in the browser:
  no server cost. `npm install` copies it to `web/public/engine/`.

## Licences

The site lists every third-party licence at `/licenses`, linked from the footer, and serves
Stockfish's licence text at `/engine/Copying.txt`.

Stockfish is GPLv3. Serving it to browsers distributes it, so the site must offer its source
(link to https://github.com/nmrugg/stockfish.js) and anything combined with it must be
GPL-compatible.

Puzzles come from the [Lichess puzzle database](https://database.lichess.org/#puzzles) (CC0).
The 3D trail uses three.js (MIT); its pieces and scenery are drawn in code.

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

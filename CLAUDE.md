# Chess Snap

Turn a screenshot of a chess challenge (the kind people share on Facebook) into a board you can check, then see the answer or try it against the computer. One page: Snap at `/`, plus Puzzles, and `/profile` (your challenges, puzzles and streak) on the trial or unlocked. No account needed: 3 screenshots and 5 puzzles a day signed out; signing in saves your progress on every device and starts a 14-day trial of everything (no daily limits, the profile), after which a one-time ₱99 unlock keeps it (vs Computer and Create stay free).

npm workspaces: `api/` (NestJS 12 on Express 5, ESM) and `web/` (Next.js 16 App Router). A git repository.

## Commands

- `npm install`: install both workspaces. Needs Node.js 24+. Postinstall copies Stockfish into `web/public/engine` and downloads chess.com pieces into `api/assets/pieces/chesscom-neo`.
- `npm run dev`: API on 3001, web on 3000. Needs `api/.env` (copy `api/.env.example`).
- `npm test`: API tests (`node:test`, boots a throwaway Postgres unless `TEST_DATABASE_URL` is set) and the web puzzle check.
- `npm run build -w web`: production build; lists every route.
- `npm run db:up` / `npm run db:down`: optional local Postgres in Docker (instead of Neon).

## Rules by area

The rules live in one file per area, imported below. Keep each file current: a behaviour change in a feature updates its file.

- How the system fits together: API, web, proxy, database, env. @docs/claude/architecture.md
- Board reading rules: upload, board detection, piece templates, turn guess, errors, cropper. @docs/claude/board-reading.md
- Editor rules: piece picker, Undo toast, new board, side to move. @docs/claude/editor.md
- Play rules: Stockfish worker, strengths, Show the answer, undo, licence of the engine. @docs/claude/play.md
- Landing page rules: hero mate-in-2 puzzle, solved card, confetti, How it works animations, copy. @docs/claude/landing.md
- Sound rules: synthesized move sounds, mute, sounds page, debug panel. @docs/claude/sound.md
- Progress rules: shared links, puzzles by level, day streak, stats, milestone badges. @docs/claude/progress.md
- Friends and online games rules: friend links, live games by long polling, leaderboard. @docs/claude/friends.md
- Profile rules: the one page for games, stats and friends, its tabs and shared cards. @docs/claude/profile.md
- Accounts and limits rules: Better Auth, anonymous cookie, daily usage, trial, 402, Polar one-time unlock, pages. @docs/claude/accounts.md
- Licences rules: Stockfish GPL, piece art, what must ship with the site. @docs/claude/licences.md
- Code conventions: Folder layout, naming, components, style, tests. @docs/claude/conventions.md

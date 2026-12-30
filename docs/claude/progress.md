# Progress rules: shared links, puzzles, streak and stats

- **What it is.** Three features that keep people coming back: share a position by link, solve puzzles by level, and a day streak with stats and milestone badges. API: `api/src/progress/` (`progress.ts`, `progress.controller.ts`), tables `streak` and `puzzle_solved`. Web: `lib/progress.ts` (pure helpers), `lib/puzzleLevels.ts`, `lib/useProgress.ts` (caches and calls), `components/Puzzles.tsx`, `PuzzleBoard.tsx`, `Stats.tsx`, `StreakBadge.tsx`, `MilestoneCard.tsx`, pages `/puzzles` and `/p`.

## Shared links

- **The position lives in the link**: `shareUrl(origin, fen)` gives `/p?fen=<encoded FEN>`. Nothing is stored and the API is never called, so links cost nothing and need no sign-in. They can't be revoked.
- `/p` (`app/p/page.tsx`, server component) checks the FEN with `sharedFen()` (chess.js, max 100 chars). Invalid → a sentence and a link to `/play`, never a crash. A valid one renders `Game` without `onEdit` (no Edit button).
- "Share link" in `Game.tsx` uses `navigator.share` when present (phones, Windows), else copies to the clipboard.

## Puzzles

- **Data**: `web/public/puzzles/<level>.json`, 200 per level, sorted easiest first, from the Lichess puzzle database (CC0, listed on `/licenses`). Built once by `node web/scripts/fetch-puzzles.mjs` (streams the zst file and stops early); the output is committed. The script's level ranges must match `LEVELS` in `lib/puzzleLevels.ts`.
- **Trail**: with no puzzle on the board, the stage shows the level as a 3D trail (`PuzzlePath.tsx`): rows of 7 tiles that snake left to right, then right to left, top to bottom. Passed tiles are green with a check, the next one carries the level's piece and is scrolled into view, the rest are wood (every 10th darker). Any tile can be played. The panel shows only how many of the level are completed, never stats.
- **Solved**: a card pops over the board (green check, confetti for a clean solve, amber check with no confetti after a miss) with "Next puzzle" and "Back to trail".
- **Level strip**: the five levels show as piece tokens ringed by their progress (`.level-strip`, `.token` with `--p` percent); locked ones are greyed with a tooltip saying what opens them.
- **Levels**: Pawn 400–1000, Knight 1000–1400, Bishop 1400–1800, Rook 1800–2200, Queen 2200–3000. Pawn is open; each next level opens after `UNLOCK_AFTER` (10) solves in the one before (`unlocked()`, display only).
- **Format** (Lichess): `fen` is before the opponent's set-up move; `moves[0]` plays itself after 600 ms, then you play `moves[1]`, the reply `moves[2]` plays after 500 ms, and so on. `checkAnswer()` also accepts any other move that mates.
- **Results**: the first wrong move or "Show the move" records a puzzle loss (once). Finishing marks the puzzle done (`POST /api/puzzles/:id/solved`) either way; only a clean solve records a win in the stats. Either way the finish counts today for the day streak. Skip records nothing.
- **Limit**: each started puzzle calls `POST /api/puzzles/start`, feature `puzzle`, 5 a day free, Pro unlimited; 402 shows `LimitCard what="puzzles"`.
- `GET /api/puzzles` → `{ solved: string[] }` (ids match `^[A-Za-z0-9]{1,16}$`).

## Streak and stats

- **Day streak, not a win streak.** It counts days with at least one finished game or puzzle (vs computer, a friend, online, or a puzzle), whatever the result. The first finish of a day adds one; more that day add nothing. Up to `SKIPS` (3) missed days in a row keep it; a 4th puts it back to 0 (`getStreak` shows 0, the next finish starts at 1). `best` never goes down. Column `streak.last_day`.
  - **Whose day.** The browser sends its local date (`localDay()` in `lib/progress.ts`) as `?day=` on both calls, so the day turns at the player's midnight. `dayFrom()` accepts it only within a day of UTC today, else uses UTC; a day before `last_day` changes nothing. Online results recorded by the server use UTC, and the leaderboard (`listFriends`) judges a lapse by UTC today.
- **One result per finished game or puzzle**: `POST /api/streak/:result?kind=game|puzzle&day=`, result `win|loss|draw`. The result only feeds the stats: every call is one attempt, `games`/`mates` for games, `puzzles`/`solved` for puzzles. `GET /api/streak?day=` → `{ current, best, games, mates, puzzles, solved, playedToday, skipsLeft }`.
- **Games** count from the side in "You play", which shows in both modes (vs computer and vs a friend). `Game.tsx` records once when the game ends (`recorded` ref); Undo after the end does not record again, Restart starts a new game. Results are reported by the browser: the stats are a fun number, not anti-cheat.
- **Milestones** 10, 20, 40, 60, 100, 150, 200, 500, 1000 (`MILESTONES` in the API, `TIERS` in `lib/progress.ts`; keep them equal). They are days in a row. The response's `milestone` (only on the call that reaches the tier) shows `MilestoneCard` over the board with confetti. Each tier has its own `StreakBadge` look in `globals.css` (`.badge-<n>`), drawn with CSS around a cburnett piece: no image files. Preview them in the debug panel ("Streak badges").
- **Sign-in merge**: `mergeProgress()` runs with the usage merge in `resolveSubject`: the account keeps the higher `current`, `best` and `last_day`, adds the stats, and takes the solved ids.
- **Display**: the current streak is always in the app rail (`AppShell.tsx`, orange when above 0; its tooltip is `streakNote()`: today counts, or skips left). `/stats` (`Stats.tsx`) shows the streak, checkmate and puzzle percentages, puzzles by level and every badge (earned in colour, others greyed). Caches `streak` and `puzzles` via `cached()`; sign-out clears them.
- Never store moves, positions or screenshots for these features (privacy page). Online games are the one place moves are stored (`docs/claude/friends.md`).

- **Tests**: `api/test/streak.test.mjs` (streak rules, milestone, kinds, puzzle limit, solved ids, sign-in merge); `web/lib/progress.check.mjs` (every puzzle replays legally, unlocking, next puzzle, answers, shared FEN, tiers).

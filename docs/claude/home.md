# Home rules

- **What it is.** `/home` (`app/home/page.tsx`, `components/Home.tsx`, inside `AppShell`): where signed-in visitors land (`proxy.ts` sends `/` there, `/signin` returns there by default) and what the rail's brand and Home item open. It works signed out too, from this browser's history and cookie.
- **Layout.** A head (your picture or `Who` initial, name, Sign in when signed out, the day streak at the right), then one row: the play panel and three board tiles (`.home-top`; on phones the panel spans the width and the tiles go two by two), then online games and recent games beside the friends card (`.home-grid`).
  - **Play panel**: Play the computer (gold, `/play?vs=computer`, see `docs/claude/board-reading.md`), Play a friend (`newGame()` then `/game/<id>`; signed out it goes to sign-in and back to `/home`), Set up a position (`/play`).
  - **Puzzle tile**: the highest open level's first unsolved puzzle, shown after the opponent's set-up move from your side (`puzzleView()`), the level's progress bar, and Next puzzle (`/puzzles?level=&next=1`, see Links in `docs/claude/progress.md`).
  - **Last game tile**: the newest game in history that is not a puzzle, at its final position (`finalFen()` replays its moves) from your side, who it was against and how it ended, and Review game (`/profile?game=<id>`). With no games it shows the starting position and Play a game.
  - **Snap tile**: an empty board with a camera, today's free screenshots left (or unlimited for Pro) and Upload (`/play`).
- **Mini boards** (`MiniBoard.tsx`): a still 8 by 8 grid from a FEN with the cburnett pieces, the board's own colours and its walnut frame. No react-chessboard, no engine.
- **Cards are reused**: `GamesCard` (signed in), `HistoryRows` (5 newest, See all goes to the Games tab) and `FriendsCard`. The challenge card hides here while `GamesCard` lists the challenge.
- **Never limited.** Home itself calls no limited endpoint; the puzzle start is counted on `/puzzles` as usual.

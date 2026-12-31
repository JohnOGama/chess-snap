# Landing page rules

- **Switched off.** `/` is the app now (`app/page.tsx` renders `ChessSnap`; `/play` and `/try` redirect there), so the landing page is not routed and `web/proxy.ts` is gone. Its pieces (`landing.css`, `HeroBoard.tsx`, `lib/puzzles.ts`) stay for now; the rules below describe it if it comes back.
- **What it was.** The marketing page at `/`. Look follows jiggicons.com: white, pills, soft grey panels, Geist 15px, sentence case.
- **Hero puzzle.** `web/components/HeroBoard.tsx`, puzzles in `web/lib/puzzles.ts` (`PUZZLES`, `pickPuzzle`, `isForcedMate`, `findKey`).
  - Always Black to move, mate in 2. Bubble: "Black to move. Checkmate in 2." A refresh or "Try another puzzle" picks a different puzzle than the last one (`sessionStorage` key `chess-snap-puzzle`).
  - Dots show legal moves; a wrong move buzzes and undoes after 1100 ms; White's reply is automatic after 650 ms.
  - Adding a puzzle: append a FEN to `PUZZLES`; `npm test -w web` (`lib/puzzles.check.mjs`) proves every puzzle is a forced mate in 2 and the picker never repeats.
- **Solved.** Full-screen canvas confetti (`Confetti.tsx`, from both bottom corners and the board; always runs, even with reduced motion), then the centred "Checkmate. Solved!" card (`.solved-card`, shared with milestones, in `globals.css`) with the white king (`wK`) jumping and landing on its side (`.solved-mark` `topple` keyframes, 0.9 s, 0.2 s delay; `topple` lives in `globals.css` because the not-found page's king uses it too).
- **How it works** cards (`card-shot`, `card-read`, `card-create`, `card-puzzles`) animate only on hover/focus with CSS keyframes in `landing.css`. They live on in the home view as `HowItWorks.tsx`; the third is "Make a puzzle, share it" (a queen drops onto the outlined square, then a green "Link copied" chip pops up), the fourth is Play puzzles (the five level pieces hop in turn).
- **The landing page never calls a limited endpoint.** Only `GET /api/me` (account menu).
- **Copy.** "Free to start" chips; closing panel stated the free limits and Pro; the app is free to start with a trial and a one-time unlock now (see `docs/claude/accounts.md`). While the API's Polar runs in sandbox the test-mode banner sits above the nav (see `docs/claude/accounts.md`). Prices in copy must match `docs/claude/accounts.md`.
- The user's machine has prefers-reduced-motion on but wants the effects: only the solved-card pop is disabled under reduced motion.

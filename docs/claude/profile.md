# Profile rules

- **What it is.** `/profile` (`app/profile/page.tsx`, `components/Profile.tsx`) is the one page for you: a header card, then four tabs. It replaced the Friends, Stats and History pages; there are no `/friends`, `/stats` or `/history` routes any more (`/friends/add/[code]` and `/game/[id]` stay).
- **Header.** Avatar (the Google picture `me.user.image`, else `Who`: a round initial coloured from the name), name (account name, else the part of the email before `@`), and one line of facts: joined (`me.user.joined`), friends, games in history, best streak. An Account pill links to `/account` (hidden on phones, where the tab bar has the account menu). Signed out it says "Guest", that games and stats stay in this browser, and offers Sign in.
- **Tabs.** Overview, Games, Stats, Friends. `?tab=` opens one (`/profile?tab=friends`); anything else opens Overview. A tab click switches at once on the client and rewrites the address with `history.replaceState`, so a refresh keeps the tab without a server round trip. The tab is checked inside `Profile.tsx`, not in the page: a server component that imports a value from a `'use client'` file gets a placeholder, not the value.
  - **Overview**: online games and challenges (`GamesCard`, signed in only), `StreakCard`, the 6 most recent games (`HistoryRows` with dates) and "See all games"; at the side `DaysCard` (last 64 days) and `FriendsCard` (faces, Share friend link, See all). Below 900 px it is one column.
  - **Games**: `HistoryList` (see History in `docs/claude/play.md`).
  - **Stats**: `StreakCard` + `DaysCard`, `LevelsCard`, `BadgesCard` (see Display in `docs/claude/progress.md`).
  - **Friends**: `InviteCard`, `GamesCard`, `Leaderboard`, or `FriendsSignIn` when signed out (see `docs/claude/friends.md`).
- **Reviewing a game** is `/profile?game=<id>` (`GameReview` in `History.tsx`); Back goes to the Games tab. It renders nothing until the browser's history is read, so a game is never reported missing on the first paint.
- **Cards are shared, not copied.** Each card is its own export in `Stats.tsx`, `Friends.tsx` or `History.tsx` and reads its own cached hooks; a new place that needs one imports it. `syncHistory()` keeps one request in flight, since several cards call `useHistory()` at once.
- While the profile is open and you are signed in, friends and challenges are re-read every 15 s.

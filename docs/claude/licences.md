# Licences rules

- **Stockfish is GPLv3.** We serve its binary, so the site must keep: the `/licenses` page (`web/app/licenses/page.tsx`) linking Stockfish's source and `/engine/Copying.txt` (copied by `web/scripts/copy-engine.mjs`), and the app footer line "Computer moves by Stockfish (GPLv3)". The owner must pick a GPL-compatible licence for our own code before publishing.
- **Piece art**: cburnett and Merida (GPLv2+), Chessnut (Apache 2.0), all listed on `/licenses`. A new piece set or library with a licence gets an entry in `ITEMS` there.
- **Puzzles** come from the Lichess puzzle database (CC0), listed on `/licenses`.
- **chess.com art is never shipped.** Its pieces are downloaded at install for reading only (git-ignored). Examples in `web/public/examples/` use only the open-licence sets (`green.png` uses Chessnut).

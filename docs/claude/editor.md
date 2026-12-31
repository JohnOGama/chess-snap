# Editor rules

- **What it is.** `web/components/Editor.tsx`: fix the read position before playing. After a screenshot it opens only when the read has uncertain squares or an impossible position (see `docs/claude/board-reading.md`); otherwise Edit in the game opens it. State is a `Pieces` map from `web/lib/position.ts` (`fromGrid`, `toFen`).
- **Click a square** opens the piece picker popover beside it (`.picker`): choose a piece or remove. This is the only way to add pieces: there is no piece palette in the panel. A hint, "Click a square to add a piece" (`.editor-hint`), sits at the top right of the stage (above the board, right-aligned, on phones). Dragging moves pieces. Uncertain squares from the reader are outlined.
- **Every change shows a toast with Undo** for 4 s, in `.toast-slot` **below the board**. It must never float over the board.
- **New board**: "Empty board" and "Starting position" buttons (from home, vs Computer starts a game from the starting position, whose Edit opens the editor, and Create a puzzle opens it on an empty board).
- **Create a puzzle** (`create` prop, from the home pill): starts on an empty board, the head says "Create a puzzle", and an × at the panel's top right (`onClose`, `.panel-close`) goes back home. The foot has the main action ("Try it yourself", or "Solve this position" after a read) and "Share as a puzzle": `sharePosition()` in `lib/share.ts` makes the `/p?fen=` link (see Shared links in `docs/claude/progress.md`). Both are disabled while `problemWith()` finds a problem.
- **No board animation** (`showAnimations: false`): every add, remove or clear shows at once; the slide/fade made edits feel slow.
- **Side to move** is chosen in the editor; `toFen(pieces, turn)` builds the FEN handed to `Game`.
- Placing or moving a piece plays its sound (see `docs/claude/sound.md`).

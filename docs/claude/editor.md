# Editor rules

- **What it is.** `web/components/Editor.tsx`: fix the read position before playing. State is a `Pieces` map from `web/lib/position.ts` (`fromGrid`, `toFen`).
- **Click a square** opens the piece picker popover beside it (`.picker`): choose a piece or remove. Dragging moves pieces. Uncertain squares from the reader are outlined.
- **Every change shows a toast with Undo** for 4 s, in `.toast-slot` **below the board**. It must never float over the board.
- **New board**: "Empty board" and "Starting position" buttons (also in `Guide.tsx` before any read).
- **Side to move** is chosen in the editor; `toFen(pieces, turn)` builds the FEN handed to `Game`.
- Placing or moving a piece plays its sound (see `docs/claude/sound.md`).

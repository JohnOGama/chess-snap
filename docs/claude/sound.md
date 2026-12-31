# Sound rules

- **What it is.** `web/lib/sound.ts`: every sound is synthesized with Web Audio. There are no audio files.
- **Moves** are a soft tap whose pitch and weight depend on the piece (`tap()` voices for p, n, b, r, q, k). Capture = knock + slide + tap. Check adds a ping, mate a rising chime, a wrong puzzle move a buzz (`playWrong`). A move rated Brilliant plays a sparkle and bell chord (`playBrilliant`): once per move, when its rating arrives, only with Move quality on, never for moves loaded for review or already played when an online game opens, and online only for your own moves (`chimed` in `useMoveQuality()`; the last two moves are checked because the rating can land after the reply).
- **Mute** is stored in `localStorage` key `chess-snap-muted`; `SoundToggle.tsx` is in every main nav; the app top bar uses `<SoundToggle compact />` (an icon; the label is kept for screen readers), the phone More sheet `<SoundToggle row />` (a switch).
- **`/sounds`** lists every sound from `web/lib/soundList.ts`. A new sound gets an entry there.
- **Debug panel** (`DebugPanel.tsx`) renders only when `NODE_ENV === 'development'` (in `web/app/layout.tsx`), grouped "Sound" and "General" (Confetti, Unlock all levels, streak badges, move ratings). Never ship it to production.

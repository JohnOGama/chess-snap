'use client';

import { useState } from 'react';

/** Red, like a marked square on chess.com or lichess. */
const MARK = { backgroundColor: 'rgba(235, 97, 80, 0.85)' };

/**
 * Right-click marks: right-click a square to mark it red, again to clear it.
 * Call `clear()` on any normal click or move. Display only; never changes the game.
 */
export function useMarks() {
  const [marks, setMarks] = useState<string[]>([]);
  return {
    toggle: (square: string) => setMarks((m) => (m.includes(square) ? m.filter((s) => s !== square) : [...m, square])),
    clear: () => setMarks((m) => (m.length ? [] : m)),
    /** Merge into squareStyles last, so a mark shows over move highlights. */
    styles: Object.fromEntries(marks.map((s) => [s, MARK])) as Record<string, React.CSSProperties>,
  };
}

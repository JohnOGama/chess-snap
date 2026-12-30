'use client';

import { useEffect, useRef } from 'react';
import type { Puzzle } from '../lib/puzzleLevels';

const COLS = 7;
const ROW = 112; // px between rows
const EDGE = 7; // % from the sides to the first and last tile of a row
const TOP = 110;

/** Where tile `i` sits: rows of 7 that snake left to right, then right to left, top to bottom. */
const spot = (i: number) => {
  const row = Math.floor(i / COLS);
  const col = row % 2 ? COLS - 1 - (i % COLS) : i % COLS;
  return { row, x: EDGE + (col * (100 - 2 * EDGE)) / (COLS - 1), y: TOP + row * ROW };
};

/** The trail: straight along a row, a round bend down at each end. */
function trail(points: { row: number; x: number; y: number }[]) {
  return points
    .map((p, i) => {
      if (i === 0) return `M${p.x},${p.y}`;
      const prev = points[i - 1];
      if (prev.row === p.row) return `L${p.x},${p.y}`;
      const out = p.x > 50 ? 8 : -8; // bulge outwards at the right or left edge
      return `C${prev.x + out},${prev.y} ${p.x + out},${p.y} ${p.x},${p.y}`;
    })
    .join(' ');
}

/**
 * The level as a snaking trail, puzzle 1 at the top left. Passed tiles are green with a check, the next
 * one carries the level's piece, the rest wait in wood. Click any tile to play it.
 */
export default function PuzzlePath({
  list,
  solved,
  next,
  piece,
  disabled,
  onPick,
}: {
  list: Puzzle[];
  solved: string[];
  next: number | null;
  piece: string;
  disabled?: boolean;
  onPick: (index: number) => void;
}) {
  const nextTile = useRef<HTMLButtonElement>(null);
  const done = new Set(solved);

  // Open at the next puzzle, not at the top of a 200-tile trail.
  useEffect(() => {
    nextTile.current?.scrollIntoView({ block: 'center' });
  }, [list, next]);

  if (!list.length) return null;
  const height = TOP * 2 + (Math.ceil(list.length / COLS) - 1) * ROW;
  const points = list.map((_, i) => spot(i));

  return (
    <div className="path" style={{ height }}>
      <svg className="path-trail" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden>
        <path d={trail(points)} />
      </svg>
      {list.map((p, i) => {
        const { x, y } = points[i];
        const state = done.has(p.id) ? 'passed' : i === next ? 'next' : 'ahead';
        return (
          <button
            key={p.id}
            ref={i === next ? nextTile : undefined}
            className={`tile ${state}${(i + 1) % 10 === 0 ? ' ten' : ''}`}
            style={{ left: `${x}%`, top: y }}
            disabled={disabled}
            title={`Puzzle ${i + 1}, rated ${p.rating}${state === 'passed' ? '. Passed' : ''}`}
            onClick={() => onPick(i)}
          >
            <span className="tile-side" />
            <span className="tile-top">
              {state === 'passed' ? (
                <svg viewBox="0 0 24 24" aria-label="Passed">
                  <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            {state === 'next' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="tile-piece" src={`/sets/cburnett/${piece}.svg`} alt="" />
            )}
          </button>
        );
      })}
    </div>
  );
}

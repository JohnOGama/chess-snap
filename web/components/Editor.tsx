'use client';

import type { Square } from 'chess.js';
import { useEffect, useState } from 'react';
import { Chessboard, defaultPieces } from 'react-chessboard';
import { problemWith, rotate, START, toFen, type Pieces, type Turn } from '../lib/position';
import { sharePosition } from '../lib/share';
import { playMove } from '../lib/sound';

const PALETTE = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
const NAMES: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
const FILES = 'abcdefgh';
const nameOf = (code: string) => `${code[0] === 'w' ? 'white' : 'black'} ${NAMES[code[1]]}`;

interface Props {
  pieces: Pieces;
  turn: Turn;
  uncertain: string[];
  onChange: (pieces: Pieces) => void;
  onTurn: (turn: Turn) => void;
  onPlay: () => void;
  /** Making a puzzle from an empty board: the panel says so. */
  create?: boolean;
  /** Shows an × in the panel that leaves the editor. */
  onClose?: () => void;
}

/** Check the scanned position and fix anything that was read wrongly. */
export default function Editor({ pieces, turn, uncertain, onChange, onTurn, onPlay, create, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const [picking, setPicking] = useState<Square | null>(null);
  const [toast, setToast] = useState<{ text: string; undo: Pieces } | null>(null);
  const problem = problemWith(pieces, turn);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPicking(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Apply a change and say what happened, with a way back. */
  const commit = (next: Pieces, text: string) => {
    setToast({ text, undo: pieces });
    onChange(next);
  };

  const place = (square: Square, piece: string | null) => {
    const old = pieces[square];
    if ((old ?? null) === piece) return;
    const next = { ...pieces };
    if (piece) next[square] = piece;
    else delete next[square];
    if (piece) playMove({ piece: piece[1].toLowerCase(), captured: old }, { check: false, mate: false });
    commit(
      next,
      !piece
        ? `Removed ${nameOf(old!)} from ${square}`
        : old
          ? `Changed ${square}: ${nameOf(old)} → ${nameOf(piece)}`
          : `Added ${nameOf(piece)} on ${square}`,
    );
  };

  const current = picking ? pieces[picking] : undefined;
  // The picker opens under the clicked square, or above it on the bottom ranks.
  const col = picking ? FILES.indexOf(picking[0]) : 0;
  const row = picking ? 8 - Number(picking[1]) : 0;

  return (
    <div className="layout">
      <p className="editor-hint">
        <svg viewBox="0 0 24 24" aria-hidden>
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 11v5M12 7.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Click a square to add a piece
      </p>
      <div className="board">
        <Chessboard
          options={{
            id: 'editor',
            // Edits show at once: the slide/fade animation made each add, remove and clear lag.
            showAnimations: false,
            position: Object.fromEntries(Object.entries(pieces).map(([s, p]) => [s, { pieceType: p! }])),
            squareStyles: {
              ...Object.fromEntries(uncertain.map((s) => [s, { boxShadow: 'inset 0 0 0 4px #e8a33d' }])),
              ...(picking ? { [picking]: { boxShadow: 'inset 0 0 0 4px #f7d55a' } } : {}),
            },
            allowDragOffBoard: true,
            onSquareClick: ({ square }) => setPicking(picking === square ? null : (square as Square)),
            onPieceDrop: ({ sourceSquare, targetSquare, piece }) => {
              setPicking(null);
              if (sourceSquare === targetSquare) return false;
              const next = { ...pieces };
              delete next[sourceSquare as Square];
              if (targetSquare) next[targetSquare as Square] = piece.pieceType;
              const name = nameOf(piece.pieceType);
              const taken = targetSquare ? pieces[targetSquare as Square] : undefined;
              if (targetSquare) playMove({ piece: piece.pieceType[1].toLowerCase(), captured: taken }, { check: false, mate: false });
              commit(
                next,
                !targetSquare
                  ? `Removed ${name} from ${sourceSquare}`
                  : `Moved ${name} ${sourceSquare} → ${targetSquare}${taken ? `, replacing ${nameOf(taken)}` : ''}`,
              );
              return true;
            },
          }}
        />

        {picking && (
          <div
            className="picker"
            role="dialog"
            aria-label={`Choose a piece for ${picking}`}
            style={{
              left: `${Math.min(col, 4) * 12.5}%`,
              ...(row < 5 ? { top: `${(row + 1) * 12.5}%` } : { bottom: `${(8 - row) * 12.5}%` }),
            }}
          >
            <div className="picker-head">
              <strong>{picking}</strong>
              <span>{current ? nameOf(current) : 'empty'}</span>
              <button aria-label="Close" onClick={() => setPicking(null)}>×</button>
            </div>
            <div className="picker-grid">
              {PALETTE.map((code) => (
                <button
                  key={code}
                  title={current ? `Change to ${nameOf(code)}` : `Add ${nameOf(code)}`}
                  aria-label={nameOf(code)}
                  aria-pressed={current === code}
                  onClick={() => {
                    place(picking, code);
                    setPicking(null);
                  }}
                >
                  {defaultPieces[code]()}
                </button>
              ))}
            </div>
            {current && (
              <button
                className="remove"
                onClick={() => {
                  place(picking, null);
                  setPicking(null);
                }}
              >
                Remove {nameOf(current)}
              </button>
            )}
          </div>
        )}

        <div className="toast-slot" role="status">
          {toast && (
            <div className="toast">
              <span>{toast.text}</span>
              <button
                onClick={() => {
                  onChange(toast.undo);
                  setToast(null);
                }}
              >
                Undo
              </button>
            </div>
          )}
        </div>
      </div>

      <aside>
        <header className="panel-head">
          {onClose && (
            <button className="panel-close" aria-label="Close and go back home" title="Close" onClick={onClose}>×</button>
          )}
          <h2>{create ? 'Create a puzzle' : 'Check the position'}</h2>
          <p>
            {create
              ? 'Click a square to add a piece, choose who moves, then share the link. Whoever opens it tries to find the best move.'
              : 'Click a square to change it, drag to move, drag off the board to remove.'}
            {uncertain.length > 0 && ` Double-check the outlined squares: ${uncertain.join(', ')}.`}
          </p>
        </header>

        <h3 className="panel-label">Position</h3>
        <div className="row">
          <span>To move</span>
          <button aria-pressed={turn === 'w'} onClick={() => onTurn('w')}>White</button>
          <button aria-pressed={turn === 'b'} onClick={() => onTurn('b')}>Black</button>
        </div>
        <div className="row">
          <span>New board</span>
          <button title="Remove every piece" onClick={() => commit({}, 'Cleared the board')}>Empty</button>
          <button title="Set up the normal starting position" onClick={() => commit({ ...START }, 'Set up the starting position')}>
            Starting position
          </button>
        </div>
        <div className="row">
          <span>Seen from</span>
          <button onClick={() => onChange(rotate(pieces))}>Black’s side: rotate</button>
        </div>

        <div className="panel-foot">
          {problem && <p className="error">{problem}</p>}
          <div className="editor-actions">
            <button className="primary" disabled={!!problem} onClick={onPlay}>
              {create ? 'Try it yourself' : 'Solve this position'}
            </button>
            <button
              disabled={!!problem}
              title="A link anyone can open to solve this position, no sign-in needed"
              onClick={async () => {
                if (await sharePosition(toFen(pieces, turn))) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }
              }}
            >
              {copied ? 'Link copied' : 'Share as a puzzle'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

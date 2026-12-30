'use client';

import { Chess, type Move, type Square } from 'chess.js';
import { useEffect, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { findKey, isForcedMate, pickPuzzle, PUZZLES } from '../lib/puzzles';
import { playMove, playWrong } from '../lib/sound';
import Confetti from './Confetti';

const HINT_DOT = 'radial-gradient(rgba(17,18,20,0.32) 19%, transparent 21%)';
const HINT_RING = 'radial-gradient(transparent 60%, rgba(17,18,20,0.32) 62%)';
const GOLD = 'rgba(255, 214, 64, 0.6)';

type State = 'play' | 'wrong' | 'reply' | 'solved';

export default function HeroBoard() {
  const game = useRef(new Chess()).current;
  // Chosen after mount so a refresh can pick a new one without a hydration mismatch.
  const [index, setIndex] = useState<number | null>(null);
  const [, setVersion] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null);
  const [state, setState] = useState<State>('play');
  const [hint, setHint] = useState<Square | null>(null);
  const [wrong, setWrong] = useState(false);
  const refresh = () => setVersion((v) => v + 1);

  const start = (next: number) => {
    game.load(PUZZLES[next].fen);
    setIndex(next);
    setSelected(null);
    setHint(null);
    setWrong(false);
    setState('play');
    refresh();
  };

  useEffect(() => start(pickPuzzle()), []); // eslint-disable-line react-hooks/exhaustive-deps

  const tryMove = (from: Square, to: Square) => {
    if (state !== 'play' || game.turn() !== 'b') return false;
    let move: Move;
    try {
      move = game.move({ from, to, promotion: 'q' });
    } catch {
      return false;
    }
    setSelected(null);
    setHint(null);
    playMove(move, { check: game.inCheck(), mate: game.isCheckmate() });

    if (game.isCheckmate()) {
      setState('solved');
    } else if (game.history().length === 1 && isForcedMate(game)) {
      // Right idea. White answers; every answer loses.
      setState('reply');
      setTimeout(() => {
        const reply = game.move(game.moves()[0]);
        playMove(reply, { check: game.inCheck(), mate: false });
        setState('play');
        refresh();
      }, 650);
    } else {
      // Show the wrong move briefly, then take it back.
      setState('wrong');
      setWrong(true);
      setTimeout(playWrong, 250);
      setTimeout(() => {
        game.undo();
        setWrong(false);
        setState('play');
        refresh();
      }, 1100);
    }
    refresh();
    return true;
  };

  if (index === null) {
    return (
      <div className="hero-board">
        <div className="board-frame board-placeholder" />
        <div className="board-bar" />
      </div>
    );
  }

  // Square colours: last move, selection, legal-move dots, hint.
  const styles: Record<string, React.CSSProperties> = {};
  const history = game.history({ verbose: true });
  const last = history.at(-1);
  if (last) styles[last.from] = styles[last.to] = { backgroundColor: wrong ? 'rgba(220, 70, 50, 0.45)' : GOLD };
  if (selected) {
    styles[selected] = { backgroundColor: GOLD };
    for (const m of game.moves({ square: selected, verbose: true })) {
      styles[m.to] = { ...styles[m.to], backgroundImage: m.captured ? HINT_RING : HINT_DOT };
    }
  }
  if (hint) styles[hint] = { ...styles[hint], boxShadow: 'inset 0 0 0 4px #111214' };

  const black = history.filter((m) => m.color === 'b').map((m) => m.san);
  const message = {
    play: history.length === 0 ? 'Black to move. Checkmate in 2.' : 'Good. Now finish it.',
    wrong: 'Not that one. Try again.',
    reply: 'White has to answer…',
    solved: 'Checkmate. Solved in 2.',
  }[state];

  return (
    <div className="hero-board">
      <div className="board-frame">
        <Chessboard
          options={{
            id: 'hero',
            position: game.fen(),
            lightSquareStyle: { backgroundColor: '#f0d9b5' },
            darkSquareStyle: { backgroundColor: '#b58863' },
            squareStyles: styles,
            canDragPiece: ({ piece }) => state === 'play' && piece.pieceType[0] === 'b',
            onPieceDrag: ({ square }) => setSelected(square as Square),
            onPieceDragCancel: () => setSelected(null),
            onPieceDrop: ({ sourceSquare, targetSquare }) => {
              const ok = !!targetSquare && tryMove(sourceSquare as Square, targetSquare as Square);
              if (!ok) setSelected(null);
              return ok;
            },
            onSquareClick: ({ square }) => {
              const target = square as Square;
              if (selected && tryMove(selected, target)) return;
              const own = game.get(target)?.color === 'b' && state === 'play';
              setSelected(own && target !== selected ? target : null);
            },
          }}
        />

        {history.length === 0 && !selected && (
          <span className="bubble">
            <b>Black to move. Checkmate in 2.</b>
            <span>Tap a black piece to see its moves</span>
          </span>
        )}

        {state === 'solved' && (
          <>
            <div className="solved-dim" />
            <Confetti />
            <div className="solved-card" role="status">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="solved-mark" src="/sets/cburnett/wK.svg" alt="" />
              <b>Checkmate. Solved!</b>
              <p>You found it: {black.join(' then ')}</p>
              <button className="primary" onClick={() => start(pickPuzzle(index))}>
                Try another puzzle
              </button>
            </div>
          </>
        )}
      </div>

      <div className="board-bar">
        <span aria-live="polite">{message}</span>
        <span className="bar-actions">
          {state === 'play' && history.length === 0 && (
            <button aria-pressed={!!hint} onClick={() => setHint(hint ? null : (findKey(game)?.from ?? null))}>
              Hint
            </button>
          )}
          {history.length > 0 && state !== 'solved' && (
            <button onClick={() => start(index)}>Start over</button>
          )}
          <button onClick={() => start(pickPuzzle(index))}>New puzzle</button>
        </span>
      </div>
    </div>
  );
}

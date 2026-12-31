'use client';

import { Chess, type Move, type Square } from 'chess.js';
import { useEffect, useRef, useState } from 'react';
import { Chessboard, type Arrow } from 'react-chessboard';
import { checkAnswer, type Puzzle } from '../lib/puzzleLevels';
import { ARROWS, useMarks } from '../lib/useMarks';
import { playMove, playWrong } from '../lib/sound';
import { saveGame, uciOf } from '../lib/history';
import { markSolved, recordResult } from '../lib/useProgress';
import BackButton from './BackButton';
import Confetti from './Confetti';
import { kingStyles } from '../lib/kings';
import MilestoneCard from './MilestoneCard';

const DOT = 'radial-gradient(rgba(17,18,20,0.32) 19%, transparent 21%)';
const RING = 'radial-gradient(transparent 60%, rgba(17,18,20,0.32) 62%)';
const GOLD = 'rgba(255, 214, 64, 0.6)';
const RED = 'rgba(220, 70, 50, 0.45)';

type State = 'setup' | 'play' | 'wrong' | 'reply' | 'solved';

const uciMove = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });

/**
 * Plays one Lichess puzzle: the opponent's set-up move plays itself, then you find each move.
 * The first mistake (or asking for the move) counts the puzzle as missed in the stats; you can
 * still finish it, and it is marked done either way. Any finished puzzle counts today for the streak.
 */
export default function PuzzleBoard({
  puzzle,
  onNext,
  nextLabel,
  children,
  footer,
  onBack,
}: {
  puzzle: Puzzle;
  onNext: () => void;
  nextLabel: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** Back to the trail of puzzles. */
  onBack?: () => void;
}) {
  const game = useRef(new Chess(puzzle.fen)).current;
  const moves = puzzle.moves.split(' ');
  const marks = useMarks();
  const [, setVersion] = useState(0);
  const [step, setStep] = useState(1);
  const [state, setState] = useState<State>('setup');
  const [selected, setSelected] = useState<Square | null>(null);
  const [hint, setHint] = useState<Arrow | null>(null);
  const [milestone, setMilestone] = useState<number | null>(null);
  const missed = useRef(false);
  const refresh = () => setVersion((v) => v + 1);

  // You play the side to move after the set-up move.
  const [side, setSide] = useState<'w' | 'b'>(() => (game.turn() === 'w' ? 'b' : 'w'));

  useEffect(() => {
    const t = setTimeout(() => {
      const move = game.move(uciMove(moves[0]));
      playMove(move, { check: game.inCheck(), mate: false });
      setSide(game.turn());
      setState('play');
      refresh();
    }, 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const miss = () => {
    if (missed.current) return;
    missed.current = true;
    recordResult('loss', 'puzzle', puzzle.rating);
  };

  const tryMove = (from: Square, to: Square) => {
    if (state !== 'play') return false;
    const piece = game.get(from);
    if (!piece || piece.color !== side) return false;
    const legal = game.moves({ square: from, verbose: true }).find((m) => m.to === to);
    if (!legal) return false;
    const expected = moves[step];
    // A promotion takes the puzzle's piece when the squares match, else a queen.
    const promotion = legal.promotion ? (expected.slice(0, 4) === from + to && expected[4]) || 'q' : '';
    const uci = from + to + promotion;
    const right = checkAnswer(game, uci, expected);
    const move: Move = game.move({ from, to, promotion: promotion || undefined });
    playMove(move, { check: game.inCheck(), mate: game.isCheckmate() });
    setSelected(null);
    setHint(null);

    if (!right) {
      miss();
      setState('wrong');
      setTimeout(playWrong, 250);
      setTimeout(() => {
        game.undo();
        setState('play');
        refresh();
      }, 1000);
    } else if (step + 1 >= moves.length || game.isCheckmate()) {
      setState('solved');
      markSolved(puzzle.id);
      saveGame({
        id: `${puzzle.id}-${Date.now()}`,
        kind: 'puzzle',
        fen: puzzle.fen,
        moves: game.history({ verbose: true }).map(uciOf),
        you: side,
        result: missed.current ? 'loss' : 'win',
        reason: missed.current ? 'solved with a miss' : 'solved',
        against: `Puzzle ${puzzle.rating}`,
      });
      if (!missed.current) recordResult('win', 'puzzle', puzzle.rating).then(setMilestone);
    } else {
      setState('reply');
      setTimeout(() => {
        const reply = game.move(uciMove(moves[step + 1]));
        playMove(reply, { check: game.inCheck(), mate: false });
        setStep(step + 2);
        setState('play');
        refresh();
      }, 500);
    }
    refresh();
    return true;
  };

  const styles: Record<string, React.CSSProperties> = {};
  const last = game.history({ verbose: true }).at(-1);
  if (last) styles[last.from] = styles[last.to] = { backgroundColor: state === 'wrong' ? RED : GOLD };
  if (selected) {
    styles[selected] = { backgroundColor: GOLD };
    for (const m of game.moves({ square: selected, verbose: true })) {
      styles[m.to] = { ...styles[m.to], backgroundImage: m.captured ? RING : DOT };
    }
  }

  for (const [sq, style] of Object.entries(kingStyles(game, null))) styles[sq] = { ...styles[sq], ...style };

  const who = side === 'w' ? 'White' : 'Black';
  const message = {
    setup: 'Watch the move…',
    play: step === 1 ? `${who} to move. Find the best move.` : 'Good. Keep going.',
    wrong: 'Not the move. Try again.',
    reply: 'Correct.',
    solved: missed.current ? 'Solved, with a miss.' : 'Solved!',
  }[state];

  return (
    <>
      {/* Back to the trail, top left of the stage like the game and editor views. */}
      {onBack && (
        <div className="stage-top">
          <BackButton onBack={onBack} />
        </div>
      )}
      <div className="layout">
        {/* Right-click marks squares, so the browser menu stays closed on the board. */}
        <div className="board" onContextMenu={(e) => e.preventDefault()}>
          <Chessboard
            options={{
              id: `puzzle-${puzzle.id}`,
              position: game.fen(),
              boardOrientation: side === 'w' ? 'white' : 'black',
              squareStyles: { ...styles, ...marks.styles },
              arrowOptions: ARROWS,
              onSquareRightClick: ({ square }) => marks.toggle(square),
              arrows: hint ? [hint] : [],
              canDragPiece: ({ piece }) => state === 'play' && piece.pieceType[0] === side,
              onPieceDrag: ({ square }) => setSelected(square as Square),
              onPieceDrop: ({ sourceSquare, targetSquare }) => {
                marks.clear();
                const ok = !!targetSquare && tryMove(sourceSquare as Square, targetSquare as Square);
                if (!ok) setSelected(null);
                return ok;
              },
              onSquareClick: ({ square }) => {
                marks.clear();
                const target = square as Square;
                if (selected && tryMove(selected, target)) return;
                const own = state === 'play' && game.get(target)?.color === side;
                setSelected(own && target !== selected ? target : null);
              },
            }}
          />
          {milestone && <MilestoneCard at={milestone} onClose={() => setMilestone(null)} />}
          {state === 'solved' && !milestone && (
            <>
              <div className="solved-dim" />
              {!missed.current && <Confetti />}
              <div className="solved-card puzzle-done" role="status">
                <span className={`done-check${missed.current ? ' helped' : ''}`} aria-hidden>
                  <svg viewBox="0 0 24 24">
                    <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <b>{missed.current ? 'Solved, with a miss' : 'Puzzle solved!'}</b>
                <p>{missed.current ? 'It is marked done. Clean solves count in your stats.' : `Rated ${puzzle.rating}.`}</p>
                <button className="primary wide" onClick={onNext} autoFocus>
                  {nextLabel}
                </button>
                {onBack && (
                  <button className="link-button" onClick={onBack}>
                    Back to trail
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        <aside className="puzzle-panel">
          <header className="panel-head">
            <h2 aria-live="polite">{message}</h2>
            <p>Puzzle rated {puzzle.rating}</p>
          </header>
          {children}
          <div className="panel-foot">
            <div className="row">
              {state !== 'solved' && (
                <button
                  disabled={state !== 'play'}
                  title="Shows the move. The puzzle then counts as missed in your stats."
                  onClick={() => {
                    miss();
                    const m = uciMove(moves[step]);
                    setHint({ startSquare: m.from, endSquare: m.to, color: 'rgba(34, 197, 94, 0.8)' });
                  }}
                >
                  Show the move
                </button>
              )}
              <button className={state === 'solved' ? 'primary wide' : undefined} onClick={onNext}>
                {state === 'solved' ? nextLabel : 'Skip'}
              </button>
            </div>
            {footer}
          </div>
        </aside>
      </div>
    </>
  );
}

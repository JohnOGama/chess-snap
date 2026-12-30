'use client';

import { Chess, type Square } from 'chess.js';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Chessboard, defaultPieces, type Arrow } from 'react-chessboard';
import { bestMove, fromUci, LEVELS, type Level } from '../lib/engine';
import { shareUrl } from '../lib/progress';
import { useMarks } from '../lib/useMarks';
import { playMove } from '../lib/sound';
import { newGame } from '../lib/useFriends';
import { recordResult } from '../lib/useProgress';
import { kingStyles, outcome } from '../lib/kings';
import GameOverCard from './GameOverCard';
import MilestoneCard from './MilestoneCard';
import ToolIcon from './ToolIcon';

// Figurine notation: 'Nf3' shows a knight icon in the mover's colour, then 'f3'. Pawn moves and castling stay text.
function figurine(m: { san: string; color: 'w' | 'b'; piece: string }) {
  if (m.piece === 'p' || m.san.startsWith('O-')) return m.san;
  return (
    <>
      <img className="move-piece" src={`/sets/cburnett/${m.color}${m.piece.toUpperCase()}.svg`} alt={m.san[0]} />
      {m.san.slice(1)}
    </>
  );
}

const PROMOTIONS = ['q', 'r', 'b', 'n'] as const;

type Premove = { from: Square; to: Square };
const PREMOVE_COLOR = 'rgba(59, 130, 246, 0.45)';

/**
 * Could `from` reach `to` once it is your turn? Checked in the current position with the side to move
 * swapped, plus pawn diagonals (a piece may arrive there to be captured). Final legality is checked
 * when the premove is played.
 */
function canPremove(game: Chess, from: Square, to: Square): boolean {
  const piece = game.get(from);
  if (!piece || from === to) return false;
  const parts = game.fen().split(' ');
  parts[1] = piece.color;
  parts[3] = '-';
  try {
    const mine = new Chess(parts.join(' '), { skipValidation: true });
    if (mine.moves({ square: from, verbose: true }).some((m) => m.to === to)) return true;
  } catch {}
  if (piece.type !== 'p') return false;
  const dir = piece.color === 'w' ? 1 : -1;
  return Math.abs(to.charCodeAt(0) - from.charCodeAt(0)) === 1 && Number(to[1]) - Number(from[1]) === dir;
}

/** The position as it will look after the premove, for display only. */
function withPremove(game: Chess, premove: Premove | null): string {
  if (!premove) return game.fen();
  try {
    const shown = new Chess(game.fen(), { skipValidation: true });
    const piece = shown.remove(premove.from);
    if (piece) {
      shown.remove(premove.to);
      shown.put(piece, premove.to);
    }
    return shown.fen();
  } catch {
    return game.fen();
  }
}

function status(game: Chess) {
  const side = game.turn() === 'w' ? 'White' : 'Black';
  if (game.isCheckmate()) return `Checkmate. ${side === 'White' ? 'Black' : 'White'} wins.`;
  if (game.isStalemate()) return 'Stalemate. Draw.';
  if (game.isDraw()) return 'Draw.';
  return `${side} to move${game.isCheck() ? ' (in check)' : ''}`;
}

export default function Game({ fen, onEdit }: { fen: string; onEdit?: () => void }) {
  const game = useRef(new Chess(fen)).current;
  const marks = useMarks();
  const router = useRouter();
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  // Against the computer by default; you take the side that is to move in the screenshot.
  const [vs, setVs] = useState<'computer' | 'friend'>('computer');
  const [you, setYou] = useState<'w' | 'b'>(() => game.turn());
  const [level, setLevel] = useState<Level>(LEVELS[3]);
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState<Arrow | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>(() => (game.turn() === 'w' ? 'white' : 'black'));
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [milestone, setMilestone] = useState<number | null>(null);
  // One result per game: set when it ends, cleared by Restart. Undo after the end does not record again.
  const recorded = useRef(false);
  // A move queued while the computer thinks; played right after its reply if still legal.
  const [premove, setPremove] = useState<Premove | null>(null);
  const premoveRef = useRef<Premove | null>(null);
  premoveRef.current = premove;
  // Set when the right button cancelled a premove or a held piece, so its release neither marks nor drops.
  const rightCancelled = useRef(false);
  // Ply shown when looking back through the moves; null shows the live position.
  const [view, setView] = useState<number | null>(null);
  // The result card can be closed to look at the final position; any new move or Restart resets it.
  const [endClosed, setEndClosed] = useState(false);

  const refresh = () => {
    setView(null);
    setEndClosed(false);
    setSelected(null);
    setPromotion(null);
    setCopied(false);
    setHint(null);
    setVersion((v) => v + 1);
  };
  const clearPremove = () => {
    premoveRef.current = null;
    setPremove(null);
  };

  // When the game ends, count it for the streak and stats from your side ("You play").
  useEffect(() => {
    if (!game.isGameOver() || recorded.current) return;
    recorded.current = true;
    const result = !game.isCheckmate() ? 'draw' : game.turn() === you ? 'loss' : 'win';
    recordResult(result, 'game').then(setMilestone);
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const computerToMove = vs === 'computer' && game.turn() !== you && !game.isGameOver();

  // The computer answers with Stockfish's move whenever it is its turn.
  useEffect(() => {
    if (!computerToMove) return;
    const position = game.fen();
    let cancelled = false;
    setThinking(true);
    bestMove(position, level).then((uci) => {
      if (cancelled || !uci || game.fen() !== position) return;
      const move = game.move(fromUci(uci));
      playMove(move, { check: game.inCheck(), mate: game.isCheckmate() });
      setThinking(false);
      // Play the queued premove in the same update as the reply, so the piece stays on its target
      // square instead of jumping back and forward. Only its sound waits, so both moves are heard.
      const queued = premoveRef.current;
      if (queued) {
        clearPremove();
        const legal = game.isGameOver()
          ? undefined
          : game.moves({ square: queued.from, verbose: true }).find((m) => m.to === queued.to);
        if (legal) {
          const mine = game.move({ from: queued.from, to: queued.to, promotion: legal.promotion ? 'q' : undefined });
          const flags = { check: game.inCheck(), mate: game.isCheckmate() };
          setTimeout(() => playMove(mine, flags), 120);
        }
      }
      refresh();
    });
    return () => {
      cancelled = true;
      setThinking(false);
    };
  }, [version, computerToMove, level, you]); // eslint-disable-line react-hooks/exhaustive-deps

  const myTurn = !computerToMove;

  const tryMove = (from: Square, to: Square, piece?: string) => {
    const legal = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!legal.length) return false;
    if (legal[0].promotion && !piece) {
      setPromotion({ from, to });
      setSelected(null);
      return false;
    }
    const move = game.move({ from, to, promotion: piece });
    playMove(move, { check: game.inCheck(), mate: game.isCheckmate() });
    refresh();
    return true;
  };

  const history = game.history({ verbose: true });
  const ply = view ?? history.length;
  const viewing = ply < history.length;
  const last = history[ply - 1];
  const styles: Record<string, React.CSSProperties> = {};
  if (last) {
    styles[last.from] = styles[last.to] = {
      backgroundColor: 'rgba(247, 213, 90, 0.65)',
    };
  }
  if (premove && !viewing) {
    styles[premove.from] = styles[premove.to] = {
      backgroundColor: PREMOVE_COLOR,
    };
  }
  if (selected && !myTurn) {
    styles[selected] = { backgroundColor: PREMOVE_COLOR };
  } else if (selected) {
    styles[selected] = { backgroundColor: 'rgba(247, 213, 90, 0.85)' };
    for (const move of game.moves({ square: selected, verbose: true })) {
      styles[move.to] = {
        ...styles[move.to],
        backgroundImage: move.captured
          ? 'radial-gradient(transparent 62%, rgba(20,20,20,0.35) 63%)'
          : 'radial-gradient(rgba(20,20,20,0.3) 18%, transparent 20%)',
      };
    }
  }

  // Red glow on a king in check; badges on both kings once the game is over.
  const end = outcome(game);
  const kings = viewing ? kingStyles(new Chess(history[ply].before), null) : kingStyles(game, end);
  for (const [sq, style] of Object.entries(kings)) styles[sq] = { ...styles[sq], ...style };

  // The scanned position may start with Black to move.
  const blackStarts = fen.split(' ')[1] === 'b';
  const offset = blackStarts ? 1 : 0;
  const moves: React.ReactNode[] = [...(blackStarts ? ['…'] : []), ...history.map(figurine)];
  const showPly = (p: number) => setView(p >= history.length ? null : Math.max(0, p));

  // Left and right arrows step through the moves, like any chess site.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowLeft') showPly(ply - 1);
      else if (e.key === 'ArrowRight') showPly(ply + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="layout">
      {/* Right-click marks squares, so the browser menu stays closed on the board. */}
      <div
        className="board"
        onContextMenu={(e) => e.preventDefault()}
        // Right button down cancels a premove, or the piece being held, at once (not on release).
        onPointerDownCapture={(e) => {
          if (e.button === 0) rightCancelled.current = false;
          const holding = (e.buttons & 1) === 1;
          if (e.button !== 2 || (!premoveRef.current && !holding)) return;
          clearPremove();
          setSelected(null);
          rightCancelled.current = true;
        }}
      >
        <Chessboard
          options={{
            id: 'game',
            position: viewing ? history[ply].before : withPremove(game, premove),
            boardOrientation: orientation,
            squareStyles: { ...styles, ...marks.styles },
            onSquareRightClick: ({ square }) => {
              if (rightCancelled.current) rightCancelled.current = false;
              else marks.toggle(square);
            },
            arrows: hint && !viewing ? [hint] : [],
            // On the computer's turn you may still drag your own pieces: that queues a premove.
            // Looking back at an earlier move, pieces stay put; a click returns to the game.
            canDragPiece: ({ piece }) =>
              viewing
                ? false
                : myTurn
                  ? piece.pieceType[0] === game.turn()
                  : !premove && !game.isGameOver() && piece.pieceType[0] === you,
            onPieceDrop: ({ sourceSquare, targetSquare }) => {
              marks.clear();
              if (rightCancelled.current) {
                rightCancelled.current = false;
                return false;
              }
              if (!targetSquare) return false;
              if (myTurn) return tryMove(sourceSquare as Square, targetSquare as Square);
              if (canPremove(game, sourceSquare as Square, targetSquare as Square)) {
                setPremove({
                  from: sourceSquare as Square,
                  to: targetSquare as Square,
                });
                setSelected(null);
              }
              return false;
            },
            onSquareClick: ({ square }) => {
              marks.clear();
              if (viewing) return setView(null);
              if (!myTurn) {
                // Computer's turn: a click cancels a queued premove, or picks a piece and then its square.
                const target = square as Square;
                if (premove) return clearPremove();
                if (selected && canPremove(game, selected, target)) {
                  setPremove({ from: selected, to: target });
                  setSelected(null);
                  return;
                }
                setSelected(game.get(target)?.color === you && target !== selected ? target : null);
                return;
              }
              const target = square as Square;
              if (selected && tryMove(selected, target)) return;
              setSelected(game.get(target)?.color === game.turn() && target !== selected ? target : null);
            },
          }}
        />
        {promotion && (
          <div className="promotion" role="dialog" aria-label="Choose promotion piece">
            {PROMOTIONS.map((p) => (
              <button key={p} className="piece" aria-label={p} onClick={() => tryMove(promotion.from, promotion.to, p)}>
                {defaultPieces[`${game.turn()}${p.toUpperCase()}`]()}
              </button>
            ))}
            <button onClick={() => setPromotion(null)}>Cancel</button>
          </div>
        )}
        {milestone && <MilestoneCard at={milestone} onClose={() => setMilestone(null)} />}
        {end && !milestone && !endClosed && !viewing && (
          <GameOverCard
            end={end}
            you={vs === 'computer' ? you : null}
            onClose={() => setEndClosed(true)}
            onAgain={() => {
              game.load(fen);
              recorded.current = false;
              clearPremove();
              refresh();
            }}
          />
        )}
      </div>

      <aside>
        <header className="panel-head">
          <h2 aria-live="polite">{thinking ? 'Computer is thinking…' : status(game)}</h2>
          {premove && (
            <p className="premove-note">
              Premove {premove.from} to {premove.to} plays after the computer's move. Click the board to cancel.
            </p>
          )}
        </header>

        <div className="row">
          <span>Opponent</span>
          <button aria-pressed={vs === 'computer'} onClick={() => setVs('computer')}>
            Computer
          </button>
          <button aria-pressed={vs === 'friend'} onClick={() => setVs('friend')}>
            A friend
          </button>
          <button
            title="Play this position live against a friend on their own device"
            onClick={async () => {
              try {
                const id = await newGame({ side: you, fen: game.fen() });
                router.push(id ? `/game/${id}` : '/signin?next=/play');
              } catch (e) {
                setOnlineError(e instanceof Error ? e.message : 'Could not start the game.');
              }
            }}
          >
            Online
          </button>
        </div>
        {onlineError && <p className="error">{onlineError}</p>}
        <div className="row">
          <span>You play</span>
          {(['w', 'b'] as const).map((side) => (
            <button
              key={side}
              aria-pressed={you === side}
              onClick={() => {
                setYou(side);
                setOrientation(side === 'w' ? 'white' : 'black');
              }}
            >
              {side === 'w' ? 'White' : 'Black'}
            </button>
          ))}
        </div>
        {vs === 'computer' && (
          <>
            <div className="row">
              <span>Strength</span>
              {LEVELS.map((l) => (
                <button key={l.name} aria-pressed={level.name === l.name} onClick={() => setLevel(l)}>
                  {l.name}
                </button>
              ))}
            </div>
          </>
        )}

        <h3 className="panel-label">Moves</h3>
        <ol className="moves">
          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => (
            <li key={i}>
              {[i * 2, i * 2 + 1].map((k) => {
                const p = k - offset + 1; // ply reached after this move
                if (k >= moves.length) return <span key={k} />;
                if (p < 1) return <span key={k}>{moves[k]}</span>;
                return (
                  <button
                    key={k}
                    className="move"
                    aria-current={p === ply ? 'true' : undefined}
                    onClick={() => showPly(p)}
                  >
                    {moves[k]}
                  </button>
                );
              })}
            </li>
          ))}
        </ol>
        {!history.length ? (
          <p className="muted small">No moves yet.</p>
        ) : (
          <div className="move-nav">
            <button title="First position" aria-label="First position" disabled={ply === 0} onClick={() => showPly(0)}>
              <ToolIcon name="start" />
            </button>
            <button title="Previous move (←)" aria-label="Previous move" disabled={ply === 0} onClick={() => showPly(ply - 1)}>
              <ToolIcon name="prev" />
            </button>
            <button title="Next move (→)" aria-label="Next move" disabled={!viewing} onClick={() => showPly(ply + 1)}>
              <ToolIcon name="next" />
            </button>
            <button title="Current position" aria-label="Current position" disabled={!viewing} onClick={() => setView(null)}>
              <ToolIcon name="end" />
            </button>
          </div>
        )}
        <div className="panel-foot tools">
          <button
            disabled={!history.length}
            onClick={() => {
              game.undo();
              // Against the computer, take back its reply too so it is your move again.
              if (vs === 'computer' && game.turn() !== you && game.history().length) game.undo();
              clearPremove();
              refresh();
            }}
          >
            <ToolIcon name="undo" />
            Undo
          </button>
          <button
            disabled={!history.length}
            onClick={() => {
              game.load(fen);
              recorded.current = false;
              clearPremove();
              refresh();
            }}
          >
            <ToolIcon name="restart" />
            Restart
          </button>
          <button onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>
            <ToolIcon name="flip" />
            Flip board
          </button>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(game.fen());
              setCopied(true);
            }}
          >
            <ToolIcon name="copy" />
            {copied ? 'Copied' : 'Copy FEN'}
          </button>
          <button
            className="tool-best"
            disabled={!myTurn || game.isGameOver()}
            title="Ask the engine for the strongest move here"
            onClick={async () => {
              const position = game.fen();
              const uci = await bestMove(position);
              if (uci && game.fen() === position) {
                setHint({
                  startSquare: uci.slice(0, 2),
                  endSquare: uci.slice(2, 4),
                  color: 'rgba(34, 197, 94, 0.8)',
                });
              }
            }}
          >
            <ToolIcon name="best" />
            Best move
          </button>
          <button
            className="tool-share"
            title="A link anyone can open to play this position, no sign-in needed"
            onClick={async () => {
              const url = shareUrl(location.origin, game.fen());
              if (navigator.share) {
                await navigator.share({ title: 'Chess Snap position', url }).catch(() => {});
              } else {
                await navigator.clipboard.writeText(url);
                setLinkCopied(true);
                setTimeout(() => setLinkCopied(false), 2000);
              }
            }}
          >
            <ToolIcon name="share" />
            {linkCopied ? 'Link copied' : 'Share link'}
          </button>
          {onEdit && (
            <button onClick={onEdit}>
              <ToolIcon name="edit" />
              Edit position
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

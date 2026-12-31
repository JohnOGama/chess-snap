'use client';

import { Chess, type Square } from 'chess.js';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { saveGame, uciOf } from '../lib/history';
import { Chessboard, defaultPieces, type Arrow } from 'react-chessboard';
import { bestMove, fromUci, LEVELS, type Level } from '../lib/engine';
import { shareUrl } from '../lib/progress';
import { useEvals } from '../lib/analysis';
import { accuracy, classify, lossOf, QUALITY, type Quality, type SideReport } from '../lib/moveQuality';
import { isBook } from '../lib/openings';
import { useSettings } from '../lib/settings';
import { useFloating } from '../lib/useFloating';
import { useMarks } from '../lib/useMarks';
import { playMove } from '../lib/sound';
import { newGame } from '../lib/useFriends';
import { recordResult } from '../lib/useProgress';
import { kingStyles, outcome } from '../lib/kings';
import BoardSettings from './BoardSettings';
import Captured from './Captured';
import MoveBadge from './MoveBadge';
import QualityIcon from './QualityIcon';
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

/** A finished game opened from History: its moves are replayed and it is not counted again. */
export interface Review {
  moves: string[];
  you: 'w' | 'b';
  vs: 'computer' | 'friend';
}

export default function Game({ fen, onEdit, review }: { fen: string; onEdit?: () => void; review?: Review }) {
  const [game] = useState(() => {
    const chess = new Chess(fen);
    for (const uci of review?.moves ?? []) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return chess;
  });
  const marks = useMarks();
  // The tools can be dragged off the panel and left anywhere on screen.
  const tools = useFloating('game-tools');
  const settings = useSettings();
  const router = useRouter();
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  // Against the computer by default; you take the side that is to move in the screenshot.
  const [vs, setVs] = useState<'computer' | 'friend'>(review?.vs ?? 'computer');
  const [you, setYou] = useState<'w' | 'b'>(() => review?.you ?? game.turn());
  const [level, setLevel] = useState<Level>(LEVELS[3]);
  const [thinking, setThinking] = useState(false);
  const [hint, setHint] = useState<Arrow | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>(() => ((review?.you ?? game.turn()) === 'w' ? 'white' : 'black'));
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [milestone, setMilestone] = useState<number | null>(null);
  // One result per game: set when it ends, cleared by Restart. Undo after the end does not record again.
  const recorded = useRef(!!review);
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

  // `keep` leaves a clicked piece selected (the computer's reply should not drop your pick).
  const refresh = (keep = false) => {
    setView(null);
    setEndClosed(false);
    setSelected((s) => (keep && s && game.get(s)?.color === game.turn() ? s : null));
    setPromotion(null);
    setCopied(false);
    setHint(null);
    setVersion((v) => v + 1);
  };
  const clearPremove = () => queuePremove(null);
  // The ref is set at once, not on the next render, so a reply landing right after the drop still sees it.
  const queuePremove = (next: Premove | null) => {
    premoveRef.current = next;
    setPremove(next);
  };
  // Plays the queued premove if it is still legal; otherwise drops it. Returns the move played.
  const playPremove = () => {
    const queued = premoveRef.current;
    if (!queued) return null;
    clearPremove();
    const legal = game.isGameOver()
      ? undefined
      : game.moves({ square: queued.from, verbose: true }).find((m) => m.to === queued.to);
    return legal ? game.move({ from: queued.from, to: queued.to, promotion: legal.promotion ? 'q' : undefined }) : null;
  };

  // When the game ends, count it for the streak and stats from your side ("You play").
  useEffect(() => {
    if (!game.isGameOver() || recorded.current) return;
    recorded.current = true;
    const result = !game.isCheckmate() ? 'draw' : game.turn() === you ? 'loss' : 'win';
    recordResult(result, 'game').then(setMilestone);
    saveGame({
      kind: vs,
      fen,
      moves: game.history({ verbose: true }).map(uciOf),
      you,
      result,
      reason: outcome(game)?.reason ?? 'draw',
      against: vs === 'computer' ? `Computer · ${level.name}` : 'A friend',
    });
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
      const mine = playPremove();
      if (mine) {
        const flags = { check: game.inCheck(), mate: game.isCheckmate() };
        setTimeout(() => playMove(mine, flags), 120);
      }
      refresh(true);
    });
    return () => {
      cancelled = true;
      setThinking(false);
    };
  }, [version, computerToMove, level, you]); // eslint-disable-line react-hooks/exhaustive-deps

  const myTurn = !computerToMove;

  // A premove can be queued just as the computer's reply lands (the drop is handled with the turn
  // from before the reply). It is then your turn with a move still queued: play it now.
  useEffect(() => {
    if (!premove || computerToMove) return;
    const mine = playPremove();
    if (!mine) return;
    playMove(mine, { check: game.inCheck(), mate: game.isCheckmate() });
    refresh();
  }, [premove, computerToMove]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // Move quality: every position is evaluated once (a second engine); each move is rated from the
  // evaluation before and after it. Nothing is asked of the engine while the setting is off.
  const positions = [fen, ...history.map((m) => m.after)];
  // Rated while the setting is on, and always once the game is over (for the report).
  const analyze = settings.quality || !!end;
  const evals = useEvals(analyze ? positions : []);
  const qualities: (Quality | null)[] = [];
  history.forEach((m, i) => {
    const before = evals.get(positions[i]);
    const after = evals.get(positions[i + 1]);
    if (!analyze || !before || !after) return qualities.push(null);
    const prev = qualities[i - 1];
    qualities.push(
      classify(before, after, {
        uci: m.from + m.to + (m.promotion ?? ''),
        piece: m.piece,
        captured: m.captured,
        hanging: new Chess(m.after).isAttacked(m.to, m.color === 'w' ? 'b' : 'w'),
        book: isBook(m.after),
        afterError: prev === 'mistake' || prev === 'blunder' || prev === 'miss',
      }),
    );
  });
  // The game report: accuracy and how many moves of each rating, per side. Ready once every move is rated.
  const rated = qualities.filter(Boolean).length;
  const sideReport = (color: 'w' | 'b'): SideReport => {
    const counts = Object.fromEntries(Object.keys(QUALITY).map((q) => [q, 0])) as Record<Quality, number>;
    const losses: number[] = [];
    history.forEach((m, i) => {
      const q = qualities[i];
      if (m.color !== color || !q) return;
      counts[q]++;
      if (q !== 'book') losses.push(lossOf(evals.get(positions[i])!, evals.get(positions[i + 1])!));
    });
    return { accuracy: accuracy(losses), counts };
  };
  const report = { w: sideReport('w'), b: sideReport('b'), rated, total: history.length };

  const moves: React.ReactNode[] = [
    ...(blackStarts ? ['…'] : []),
    ...history.map((m, i) => {
      const q = qualities[i];
      return (
        <>
          {figurine(m)}
          {q && (
            <span className="move-q" title={QUALITY[q].label}>
              <QualityIcon quality={q} size={15} />
            </span>
          )}
        </>
      );
    }),
  ];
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
      <BoardSettings />
      {/* Right-click marks squares, so the browser menu stays closed on the board. */}
      <div
        className="board with-captures"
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
                queuePremove({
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
                  queuePremove({ from: selected, to: target });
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
        {analyze && last && <MoveBadge square={last.to} quality={qualities[ply - 1]} orientation={orientation} />}
        <Captured fen={viewing ? history[ply].before : game.fen()} bottom={orientation === 'white' ? 'w' : 'b'} />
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
            report={report}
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
          {analyze && last && qualities[ply - 1] && (
            <p className="quality-line" style={{ color: `color-mix(in srgb, ${QUALITY[qualities[ply - 1]!].color} 80%, var(--ink))` }}>
              <QualityIcon quality={qualities[ply - 1]!} size={22} />
              <span>
                <b>{last.san}</b> {QUALITY[qualities[ply - 1]!].phrase}
              </span>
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
        {!history.length && <p className="muted small">No moves yet.</p>}
        {/* Two main actions on top, then the other tools as one icon bar with small labels. */}
        <div ref={tools.ref} className={`panel-foot game-tools${tools.floating ? ' floating' : ''}`} style={tools.style}>
          <div className="tool-grip">
            <span
              className="grip"
              role="button"
              tabIndex={-1}
              title="Drag to move these tools anywhere. Double-click to put them back."
              aria-label="Move the game tools"
              {...tools.gripProps}
            >
              <svg viewBox="0 0 24 8" aria-hidden>
                {[4, 9, 14, 19, 24].map((x) => [2, 6].map((y) => <circle key={`${x}-${y}`} cx={x - 2} cy={y} r="1.3" />))}
              </svg>
            </span>
            {tools.floating && (
              <button className="dock" title="Put the tools back in the panel" onClick={tools.dock}>
                Put back
              </button>
            )}
          </div>
          <div className="tool-main">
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
              {linkCopied ? 'Link copied' : 'Share'}
            </button>
          </div>
          {/* Step through the moves: first position, back, forward, back to the game. Arrow keys too. */}
          <div className="tool-nav" role="toolbar" aria-label="Moves">
            <button title="First position" aria-label="First position" disabled={ply === 0} onClick={() => showPly(0)}>
              <ToolIcon name="start" />
            </button>
            <button title="Previous move (←)" aria-label="Previous move" disabled={ply === 0} onClick={() => showPly(ply - 1)}>
              <ToolIcon name="prev" />
            </button>
            <button title="Next move (→)" aria-label="Next move" disabled={!viewing} onClick={() => showPly(ply + 1)}>
              <ToolIcon name="next" />
            </button>
            <button title="Back to the game" aria-label="Back to the game" disabled={!viewing} onClick={() => setView(null)}>
              <ToolIcon name="end" />
            </button>
          </div>
          <div className="tool-bar" role="toolbar" aria-label="Game tools">
            <button
              title="Take back your last move"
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
              <span>Undo</span>
            </button>
            <button
              title="Start this position again"
              disabled={!history.length}
              onClick={() => {
                game.load(fen);
                recorded.current = false;
                clearPremove();
                refresh();
              }}
            >
              <ToolIcon name="restart" />
              <span>Restart</span>
            </button>
            <button title="Flip the board" onClick={() => setOrientation(orientation === 'white' ? 'black' : 'white')}>
              <ToolIcon name="flip" />
              <span>Flip</span>
            </button>
            <button
              title="Copy the position as FEN"
              onClick={async () => {
                await navigator.clipboard.writeText(game.fen());
                setCopied(true);
              }}
            >
              <ToolIcon name="copy" />
              <span>{copied ? 'Copied' : 'FEN'}</span>
            </button>
            {onEdit && (
              <button title="Change the pieces" onClick={onEdit}>
                <ToolIcon name="edit" />
                <span>Edit</span>
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

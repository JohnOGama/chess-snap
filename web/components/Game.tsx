'use client';

import { Chess, type Square } from 'chess.js';
import { useEffect, useRef, useState } from 'react';
import { saveGame, uciOf } from '../lib/history';
import { Chessboard, defaultPieces, type Arrow } from 'react-chessboard';
import { bestMove, fromUci, LEVELS, type Level } from '../lib/engine';
import { sharePosition } from '../lib/share';
import { QUALITY } from '../lib/moveQuality';
import { useSettings } from '../lib/settings';
import { ARROWS, useMarks } from '../lib/useMarks';
import { useMoveQuality } from '../lib/useMoveQuality';
import { playMove } from '../lib/sound';
import { numbered, solve, type Answer } from '../lib/solve';
import { recordResult, tryChallenge } from '../lib/useProgress';
import { useMe } from '../lib/useMe';
import { kingStyles, outcome } from '../lib/kings';
import BoardSettings from './BoardSettings';
import Captured from './Captured';
import MoveBadge from './MoveBadge';
import MoveList from './MoveList';
import QualityIcon from './QualityIcon';
import GameOverCard from './GameOverCard';
import GameTools from './GameTools';
import MilestoneCard from './MilestoneCard';
import ToolIcon from './ToolIcon';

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

/** `shared`: opened from someone's link (/p), so the help line says it is their puzzle. */
export default function Game({ fen, onEdit, review, shared }: { fen: string; onEdit?: () => void; review?: Review; shared?: boolean }) {
  const [game] = useState(() => {
    const chess = new Chess(fen);
    for (const uci of review?.moves ?? []) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return chess;
  });
  const marks = useMarks();
  const settings = useSettings();
  // The engine's answer for the shown position (Show the answer); cleared by any move.
  const [answer, setAnswer] = useState<{ fen: string; found: Answer | null } | null>(null);
  const [solving, setSolving] = useState(false);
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
  const { me } = useMe();
  // One try per position opened (not reviews); Restart and Play again add one each. The ref keeps dev double effects to one.
  const tried = useRef(!!review);
  useEffect(() => {
    if (tried.current) return;
    tried.current = true;
    tryChallenge();
  }, []);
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
    setAnswer(null);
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
  // Move quality: rated while the setting is on, and always once the game is over (for the report).
  const analyze = settings.quality || !!end;
  const { qualities, report } = useMoveQuality(fen, history, analyze, () => settings.quality);
  const showPly = (p: number) => setView(p >= history.length ? null : Math.max(0, p));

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
            arrowOptions: ARROWS,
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
            signIn={!!me && !me.user}
            onAgain={() => {
              tryChallenge();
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
          {!review && !history.length && !answer && (
            <p>
              {shared && 'Someone shared this puzzle with you. '}Find the best move: play it on the board against the computer, or tap Show the answer.
            </p>
          )}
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

        {answer && (
          <section className="answer" aria-live="polite">
            {answer.found ? (
              <>
                <b>
                  {answer.found.mate === null
                    ? `Best line (${answer.found.cp >= 0 ? '+' : ''}${(answer.found.cp / 100).toFixed(1)})`
                    : answer.found.mate > 0
                      ? `Mate in ${answer.found.mate}`
                      : `${answer.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} gets mated in ${-answer.found.mate}`}
                </b>
                <p>{numbered(answer.fen, answer.found.line)}</p>
              </>
            ) : (
              <b>No moves left: the game is over.</b>
            )}
          </section>
        )}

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

        <MoveList history={history} blackStarts={blackStarts} qualities={qualities} ply={ply} onShow={showPly} />
        {/* Two main actions on top, then the other tools as one icon bar with small labels. */}
        <GameTools
          ply={ply}
          total={history.length}
          onShow={showPly}
          main={
            <>
              <button
                className="tool-best"
                disabled={solving || thinking || game.isGameOver()}
                title="The engine's winning line from here: mate in N, or the best moves"
                onClick={async () => {
                  const position = game.fen();
                  setSolving(true);
                  const found = await solve(position);
                  setSolving(false);
                  if (game.fen() !== position) return;
                  setAnswer({ fen: position, found });
                  if (found) setHint({ startSquare: found.first.slice(0, 2), endSquare: found.first.slice(2, 4), color: 'rgba(34, 197, 94, 0.8)' });
                }}
              >
                <ToolIcon name="best" />
                {solving ? 'Solving…' : 'Show the answer'}
              </button>
              <button
                className="tool-share"
                title="A link anyone can open to play this position, no sign-in needed"
                onClick={async () => {
                  if (await sharePosition(game.fen(), 'Chess Snap position')) {
                    setLinkCopied(true);
                    setTimeout(() => setLinkCopied(false), 2000);
                  }
                }}
              >
                <ToolIcon name="share" />
                {linkCopied ? 'Link copied' : 'Share'}
              </button>
            </>
          }
        >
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
              // Restarting an unfinished game against the computer is a failed attempt (see challengeStats).
              if (!recorded.current && vs === 'computer')
                saveGame({ kind: vs, fen, moves: history.map(uciOf), you, result: 'loss', reason: 'restarted', against: `Computer · ${level.name}` });
              tryChallenge();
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
        </GameTools>
      </aside>
    </div>
  );
}

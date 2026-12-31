'use client';

import { Chess, type Square } from 'chess.js';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { TIERS } from '../lib/progress';
import { playMove } from '../lib/sound';
import { refreshFriends, shareLink } from '../lib/useFriends';
import { useMarks } from '../lib/useMarks';
import { refreshProgress } from '../lib/useProgress';
import { kingStyles, outcome, type Outcome } from '../lib/kings';
import Captured from './Captured';
import GameOverCard from './GameOverCard';
import { saveGame } from '../lib/history';
import MilestoneCard from './MilestoneCard';
import ToolIcon from './ToolIcon';

interface View {
  id: string;
  fen: string;
  moves: string[];
  white: { id: string; name: string } | null;
  black: { id: string; name: string } | null;
  status: 'waiting' | 'active' | 'over';
  result: 'w' | 'b' | 'draw' | null;
  reason: string | null;
  version: number;
  you: 'w' | 'b' | null;
  canJoin: boolean;
}

const GOLD = 'rgba(247, 213, 90, 0.65)';
const DOT = 'radial-gradient(rgba(20,20,20,0.3) 18%, transparent 20%)';
const RING = 'radial-gradient(transparent 62%, rgba(20,20,20,0.35) 63%)';

function replay(fen: string, moves: string[]) {
  const chess = new Chess(fen);
  for (const uci of moves) chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return chess;
}

const sideName = (s: 'w' | 'b') => (s === 'w' ? 'White' : 'Black');

/**
 * A live game against a friend. Moves go to the API; the other player's moves arrive through one
 * request that the server holds open until something changes (long polling).
 */
export default function OnlineGame({ id }: { id: string }) {
  const [g, setG] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [selected, setSelected] = useState<Square | null>(null);
  const [endClosed, setEndClosed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [milestone, setMilestone] = useState<number | null>(null);
  const marks = useMarks();
  const seen = useRef<number | null>(null);

  // Load, then keep one waiting request open; each answer is the newest game.
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    (async () => {
      let version: number | null = null;
      while (alive) {
        try {
          const r = await fetch(`/api/games/${id}${version === null ? '' : `?after=${version}`}`, { signal: controller.signal });
          if (r.status === 401) return setSignedOut(true);
          if (!r.ok) {
            setError((await r.json().catch(() => null))?.message ?? 'Could not load the game.');
            return;
          }
          const next: View = await r.json();
          version = next.version;
          setG(next);
          if (next.status === 'over') break; // nothing more will change
        } catch {
          if (!alive) return;
          await new Promise((res) => setTimeout(res, 2000)); // offline: try again shortly
        }
      }
    })();
    return () => {
      alive = false;
      controller.abort();
    };
  }, [id]);

  const chess = g ? replay(g.fen, g.moves) : null;

  // Sound for moves that arrive from the other player, and the end of the game.
  useEffect(() => {
    if (!g || !chess) return;
    const count = g.moves.length;
    if (seen.current !== null && count > seen.current) {
      const last = chess.history({ verbose: true }).at(-1);
      if (last && last.color !== g.you) playMove(last, { check: chess.inCheck(), mate: chess.isCheckmate() });
    }
    seen.current = count;
  }, [g?.version]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the game ends, the server has counted it; show a milestone if this win reached one.
  useEffect(() => {
    if (g?.status !== 'over' || !g.you) return;
    saveGame({
      id: g.id,
      kind: 'online',
      fen: g.fen,
      moves: g.moves,
      you: g.you,
      result: g.result === 'draw' ? 'draw' : g.result === g.you ? 'win' : 'loss',
      reason: g.reason ?? 'checkmate',
      against: (g.you === 'w' ? g.black : g.white)?.name ?? 'A friend',
    });
    refreshFriends();
    refreshProgress().then((p) => {
      if (g.result === g.you && p && TIERS.some((t) => t.at === p.current)) setMilestone(p.current);
    });
  }, [g?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (signedOut) {
    return (
      <section className="card-panel shared-missing">
        <h2>Sign in to play this game</h2>
        <p>Online games are between two accounts, so each move is saved for both of you.</p>
        <Link href={`/signin?next=/game/${id}`} className="pill dark-solid">Sign in</Link>
      </section>
    );
  }
  if (error && !g) {
    return (
      <section className="card-panel shared-missing">
        <h2>{error}</h2>
        <Link href="/profile?tab=friends" className="pill dark-solid">Go to friends</Link>
      </section>
    );
  }
  if (!g || !chess) return <div className="layout" />;

  const myTurn = g.status === 'active' && chess.turn() === g.you;
  const orientation = (g.you === 'b') !== flipped ? 'black' : 'white';
  const opponent = g.you === 'w' ? g.black : g.white;

  const move = async (from: Square, to: Square) => {
    if (!myTurn) return false;
    const legal = chess.moves({ square: from, verbose: true }).find((m) => m.to === to);
    if (!legal) return false;
    const uci = from + to + (legal.promotion ? 'q' : '');
    const made = chess.move({ from, to, promotion: legal.promotion ? 'q' : undefined });
    playMove(made, { check: chess.inCheck(), mate: chess.isCheckmate() });
    setSelected(null);
    // Show it at once; the server's answer (through the open request) confirms it.
    setG({ ...g, moves: [...g.moves, uci] });
    seen.current = g.moves.length + 1;
    const r = await fetch(`/api/games/${id}/move/${uci}`, { method: 'POST' });
    if (!r.ok) {
      setError((await r.json().catch(() => null))?.message ?? 'That move did not go through.');
      setG(g); // take it back
    } else setError(null);
    return true;
  };

  const styles: Record<string, React.CSSProperties> = {};
  const last = chess.history({ verbose: true }).at(-1);
  if (last) styles[last.from] = styles[last.to] = { backgroundColor: GOLD };
  if (selected) {
    styles[selected] = { backgroundColor: 'rgba(247, 213, 90, 0.85)' };
    for (const m of chess.moves({ square: selected, verbose: true })) {
      styles[m.to] = { ...styles[m.to], backgroundImage: m.captured ? RING : DOT };
    }
  }

  // The server's result is the truth (it knows about resignations); the position names the draw kind.
  let end: Outcome | null = null;
  if (g.status === 'over' && g.result) {
    const winner = g.result === 'draw' ? null : g.result;
    end = g.reason === 'resigned' ? { winner, reason: 'resigned' } : (outcome(chess) ?? { winner, reason: g.reason ?? 'agreement' });
  }
  for (const [sq, style] of Object.entries(kingStyles(chess, end))) styles[sq] = { ...styles[sq], ...style };

  const link = `${typeof location === 'undefined' ? '' : location.origin}/game/${id}`;
  let title: string;
  if (g.status === 'waiting') title = g.canJoin ? `${(g.white ?? g.black)?.name} invited you` : 'Waiting for your friend';
  else if (g.status === 'active') title = myTurn ? 'Your move' : g.you ? `${opponent?.name ?? 'Your friend'} is thinking…` : `${sideName(chess.turn())} to move`;
  else if (g.result === 'draw') title = 'Draw';
  else if (g.you) title = g.result === g.you ? 'You win' : 'You lose';
  else title = `${sideName(g.result!)} wins`;
  const reason = { checkmate: 'by checkmate', resigned: 'by resignation', stalemate: 'by stalemate', draw: '' }[g.reason ?? ''] ?? '';

  const sans = chess.history();
  const blackStarts = g.fen.split(' ')[1] === 'b';
  const list = [...(blackStarts ? ['…'] : []), ...sans];

  return (
    <div className="layout">
      {/* Right-click marks squares, so the browser menu stays closed on the board. */}
      <div className="board with-captures" onContextMenu={(e) => e.preventDefault()}>
        <Chessboard
          options={{
            id: `online-${id}`,
            position: chess.fen(),
            boardOrientation: orientation,
            squareStyles: { ...styles, ...marks.styles },
            onSquareRightClick: ({ square }) => marks.toggle(square),
            canDragPiece: ({ piece }) => myTurn && piece.pieceType[0] === g.you,
            onPieceDrop: ({ sourceSquare, targetSquare }) => {
              marks.clear();
              if (!targetSquare) return false;
              const legal = chess.moves({ square: sourceSquare as Square, verbose: true }).some((m) => m.to === targetSquare);
              if (legal) move(sourceSquare as Square, targetSquare as Square);
              return legal;
            },
            onSquareClick: ({ square }) => {
              marks.clear();
              const target = square as Square;
              if (selected && chess.moves({ square: selected, verbose: true }).some((m) => m.to === target)) {
                move(selected, target);
                return;
              }
              setSelected(myTurn && chess.get(target)?.color === g.you && target !== selected ? target : null);
            },
          }}
        />
        <Captured fen={chess.fen()} bottom={orientation === 'white' ? 'w' : 'b'} />
        {milestone && <MilestoneCard at={milestone} onClose={() => setMilestone(null)} />}
        {end && !milestone && !endClosed && <GameOverCard end={end} you={g.you ?? null} onClose={() => setEndClosed(true)} />}
      </div>

      <aside>
        <header className="panel-head">
          <h2 aria-live="polite">{title}</h2>
          <p>{g.status === 'over' ? `${reason ? `${reason[0].toUpperCase()}${reason.slice(1)}. ` : ''}It counts for both streaks.` : 'Live game. Moves appear on both screens.'}</p>
        </header>

        {g.status === 'waiting' && !g.canJoin && (
          <section className="invite">
            <p>Send this link to a friend. The game starts when they open it.</p>
            <code>{link}</code>
            <button
              className="primary wide"
              onClick={async () => {
                setCopied(await shareLink(link, 'Play chess with me'));
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? 'Link copied' : 'Share game link'}
            </button>
          </section>
        )}
        {g.canJoin && (
          <button
            className="primary wide"
            onClick={async () => {
              const r = await fetch(`/api/games/${id}/join`, { method: 'POST' });
              if (!r.ok) setError((await r.json().catch(() => null))?.message ?? 'Could not join.');
            }}
          >
            Play as {g.white ? 'Black' : 'White'}
          </button>
        )}
        {error && <p className="error">{error}</p>}

        <h3 className="panel-label">Players</h3>
        <ul className="seats">
          {(['w', 'b'] as const).map((s) => {
            const p = s === 'w' ? g.white : g.black;
            return (
              <li key={s} className={g.status === 'active' && chess.turn() === s ? 'to-move' : undefined}>
                <i className={`seat-dot ${s}`} />
                <b>{p?.name ?? 'Open seat'}</b>
                {g.you === s && <span className="muted small">you</span>}
              </li>
            );
          })}
        </ul>

        <h3 className="panel-label">Moves</h3>
        <ol className="moves">
          {Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => (
            <li key={i}>
              <span>{list[i * 2]}</span>
              <span>{list[i * 2 + 1]}</span>
            </li>
          ))}
        </ol>
        {!sans.length && <p className="muted small">No moves yet.</p>}

        <div className="panel-foot tools">
          {g.status === 'active' && g.you && (
            <button
              className="tool-resign"
              onClick={async () => {
                if (!confirm('Resign this game? It counts as a loss.')) return;
                await fetch(`/api/games/${id}/resign`, { method: 'POST' });
              }}
            >
              <ToolIcon name="flag" />
              Resign
            </button>
          )}
          <button onClick={() => setFlipped(!flipped)}>
            <ToolIcon name="flip" />
            Flip board
          </button>
          <Link href="/profile?tab=friends" className="button-link">
            <ToolIcon name="friends" />
            Friends
          </Link>
        </div>
      </aside>
    </div>
  );
}

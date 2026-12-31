'use client';

import { Chess, type Square } from 'chess.js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { QUALITY } from '../lib/moveQuality';
import { shareUrl, TIERS } from '../lib/progress';
import { useSettings } from '../lib/settings';
import { playMove } from '../lib/sound';
import { refreshFriends, shareLink } from '../lib/useFriends';
import { ARROWS, useMarks } from '../lib/useMarks';
import { useMoveQuality } from '../lib/useMoveQuality';
import { refreshProgress } from '../lib/useProgress';
import { kingStyles, outcome, type Outcome } from '../lib/kings';
import BoardSettings from './BoardSettings';
import Captured from './Captured';
import GameOverCard from './GameOverCard';
import GameTools from './GameTools';
import { saveGame } from '../lib/history';
import MilestoneCard from './MilestoneCard';
import MoveBadge from './MoveBadge';
import MoveList from './MoveList';
import QualityIcon from './QualityIcon';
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
 * request that the server holds open until something changes (long polling). The board, move list,
 * tools, ratings and report are the computer game's (MoveList, GameTools, useMoveQuality).
 */
export default function OnlineGame({ id }: { id: string }) {
  const [g, setG] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [selected, setSelected] = useState<Square | null>(null);
  const [endClosed, setEndClosed] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [fenCopied, setFenCopied] = useState(false);
  const [milestone, setMilestone] = useState<number | null>(null);
  // Ply shown when looking back through the moves; null shows the live game.
  const [view, setView] = useState<number | null>(null);
  const marks = useMarks();
  const settings = useSettings();
  const router = useRouter();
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
  const history = chess ? chess.history({ verbose: true }) : null;
  const over = g?.status === 'over';
  // While the game is live only your own moves are rated: rating the other player's moves would tell you
  // when they blundered, which is engine help against a person. Once it is over, every move shows its rating and the report.
  const mine = (i: number) => !!g?.you && history?.[i]?.color === g.you;
  const { qualities, report } = useMoveQuality(g?.fen ?? '', history, settings.quality || over, (i) => settings.quality && mine(i));

  // Sound for moves that arrive from the other player, and the end of the game. A new move shows the live game.
  useEffect(() => {
    if (!g || !chess) return;
    const count = g.moves.length;
    if (seen.current !== null && count > seen.current) {
      const last = chess.history({ verbose: true }).at(-1);
      if (last && last.color !== g.you) playMove(last, { check: chess.inCheck(), mate: chess.isCheckmate() });
      setView(null);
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
  if (!g || !chess || !history) return <div className="layout" />;

  const myTurn = g.status === 'active' && chess.turn() === g.you;
  const orientation = (g.you === 'b') !== flipped ? 'black' : 'white';
  const opponent = g.you === 'w' ? g.black : g.white;
  const ply = view ?? history.length;
  const viewing = ply < history.length;
  const showPly = (p: number) => setView(p >= history.length ? null : Math.max(0, p));
  const shown = qualities.map((q, i) => (over || mine(i) ? q : null));
  const rate = settings.quality || over;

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
  const last = history[ply - 1];
  if (last) styles[last.from] = styles[last.to] = { backgroundColor: GOLD };
  if (selected && !viewing) {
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
  const kings = viewing ? kingStyles(new Chess(history[ply].before), null) : kingStyles(chess, end);
  for (const [sq, style] of Object.entries(kings)) styles[sq] = { ...styles[sq], ...style };

  const link = `${typeof location === 'undefined' ? '' : location.origin}/game/${id}`;
  let title: string;
  if (g.status === 'waiting') title = g.canJoin ? `${(g.white ?? g.black)?.name} invited you` : 'Waiting for your friend';
  else if (g.status === 'active') title = myTurn ? 'Your move' : g.you ? `${opponent?.name ?? 'Your friend'} is thinking…` : `${sideName(chess.turn())} to move`;
  else if (g.result === 'draw') title = 'Draw';
  else if (g.you) title = g.result === g.you ? 'You win' : 'You lose';
  else title = `${sideName(g.result!)} wins`;
  const reason = { checkmate: 'by checkmate', resigned: 'by resignation', stalemate: 'by stalemate', draw: '' }[g.reason ?? ''] ?? '';
  const q = ply > 0 ? shown[ply - 1] : null;

  return (
    <div className="layout">
      <BoardSettings />
      {/* Right-click marks squares, so the browser menu stays closed on the board. */}
      <div className="board with-captures" onContextMenu={(e) => e.preventDefault()}>
        <Chessboard
          options={{
            id: `online-${id}`,
            position: viewing ? history[ply].before : chess.fen(),
            boardOrientation: orientation,
            squareStyles: { ...styles, ...marks.styles },
            arrowOptions: ARROWS,
            onSquareRightClick: ({ square }) => marks.toggle(square),
            // Looking back at an earlier move, pieces stay put; a click returns to the game.
            canDragPiece: ({ piece }) => !viewing && myTurn && piece.pieceType[0] === g.you,
            onPieceDrop: ({ sourceSquare, targetSquare }) => {
              marks.clear();
              if (!targetSquare) return false;
              const legal = chess.moves({ square: sourceSquare as Square, verbose: true }).some((m) => m.to === targetSquare);
              if (legal) move(sourceSquare as Square, targetSquare as Square);
              return legal;
            },
            onSquareClick: ({ square }) => {
              marks.clear();
              if (viewing) return setView(null);
              const target = square as Square;
              if (selected && chess.moves({ square: selected, verbose: true }).some((m) => m.to === target)) {
                move(selected, target);
                return;
              }
              setSelected(myTurn && chess.get(target)?.color === g.you && target !== selected ? target : null);
            },
          }}
        />
        {rate && last && (over || mine(ply - 1)) && <MoveBadge square={last.to} quality={q} orientation={orientation} />}
        <Captured fen={viewing ? history[ply].before : chess.fen()} bottom={orientation === 'white' ? 'w' : 'b'} />
        {milestone && <MilestoneCard at={milestone} onClose={() => setMilestone(null)} />}
        {end && !milestone && !endClosed && !viewing && (
          <GameOverCard end={end} you={g.you ?? null} them={opponent?.name} report={report} onClose={() => setEndClosed(true)} />
        )}
      </div>

      <aside>
        <header className="panel-head">
          <h2 aria-live="polite">{title}</h2>
          <p>{g.status === 'over' ? `${reason ? `${reason[0].toUpperCase()}${reason.slice(1)}. ` : ''}It counts for both streaks.` : 'Live game. Moves appear on both screens.'}</p>
          {rate && last && q && (
            <p className="quality-line" style={{ color: `color-mix(in srgb, ${QUALITY[q].color} 80%, var(--ink))` }}>
              <QualityIcon quality={q} size={22} />
              <span>
                <b>{last.san}</b> {QUALITY[q].phrase}
              </span>
            </p>
          )}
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

        <MoveList history={history} blackStarts={g.fen.split(' ')[1] === 'b'} qualities={shown} ply={ply} onShow={showPly} />
        {/* No Best move, Undo or Restart here: a live game against a person cannot ask the engine or be taken back. */}
        <GameTools
          ply={ply}
          total={history.length}
          onShow={showPly}
          main={
            <button
              className="tool-share"
              title="A link anyone can open to play this position, no sign-in needed"
              onClick={async () => {
                setLinkCopied(await shareLink(shareUrl(location.origin, chess.fen()), 'Chess Snap position'));
                setTimeout(() => setLinkCopied(false), 2000);
              }}
            >
              <ToolIcon name="share" />
              {linkCopied ? 'Link copied' : 'Share'}
            </button>
          }
        >
          {g.status === 'active' && g.you && (
            <button
              className="tool-resign"
              title="Give up this game. It counts as a loss."
              onClick={async () => {
                if (!confirm('Resign this game? It counts as a loss.')) return;
                await fetch(`/api/games/${id}/resign`, { method: 'POST' });
              }}
            >
              <ToolIcon name="flag" />
              <span>Resign</span>
            </button>
          )}
          <button title="Flip the board" onClick={() => setFlipped(!flipped)}>
            <ToolIcon name="flip" />
            <span>Flip</span>
          </button>
          <button
            title="Copy the position as FEN"
            onClick={async () => {
              await navigator.clipboard.writeText(chess.fen());
              setFenCopied(true);
              setTimeout(() => setFenCopied(false), 2000);
            }}
          >
            <ToolIcon name="copy" />
            <span>{fenCopied ? 'Copied' : 'FEN'}</span>
          </button>
          <button title="Your friends and games" onClick={() => router.push('/profile?tab=friends')}>
            <ToolIcon name="friends" />
            <span>Friends</span>
          </button>
        </GameTools>
      </aside>
    </div>
  );
}

import type { Move } from 'chess.js';
import { QUALITY, type Quality } from '../lib/moveQuality';
import QualityIcon from './QualityIcon';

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

/**
 * The move list of Game and OnlineGame: numbered rows in figurine notation, each move's rating icon,
 * the shown move in black. A click shows the position after that move (`onShow(ply)`).
 * `blackStarts`: the start position has Black to move, so the first row opens with "…".
 */
export default function MoveList({
  history,
  blackStarts,
  qualities,
  ply,
  onShow,
}: {
  history: Move[];
  blackStarts: boolean;
  qualities: (Quality | null)[];
  ply: number;
  onShow: (ply: number) => void;
}) {
  const offset = blackStarts ? 1 : 0;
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
  return (
    <>
      <h3 className="panel-label">Moves</h3>
      <ol className="moves">
        {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => (
          <li key={i}>
            {[i * 2, i * 2 + 1].map((k) => {
              const p = k - offset + 1; // ply reached after this move
              if (k >= moves.length) return <span key={k} />;
              if (p < 1) return <span key={k}>{moves[k]}</span>;
              return (
                <button key={k} className="move" aria-current={p === ply ? 'true' : undefined} onClick={() => onShow(p)}>
                  {moves[k]}
                </button>
              );
            })}
          </li>
        ))}
      </ol>
      {!history.length && <p className="muted small">No moves yet.</p>}
    </>
  );
}

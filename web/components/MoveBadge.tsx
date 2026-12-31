import { type Quality } from '../lib/moveQuality';
import QualityIcon from './QualityIcon';

/**
 * The rating of the last move, as a round icon on the top-right corner of the square the piece
 * landed on. `quality` null means the engine is still rating it (a small grey dot).
 */
export default function MoveBadge({
  square,
  quality,
  orientation,
}: {
  square: string;
  quality: Quality | null;
  orientation: 'white' | 'black';
}) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;
  return (
    <span
      key={`${square}-${quality}`}
      className={`move-badge${quality ? '' : ' thinking'}`}
      style={{ left: `${(col + 1) * 12.5}%`, top: `${row * 12.5}%` }}
    >
      {quality ? <QualityIcon quality={quality} size={100} /> : <span aria-label="Rating the move" />}
    </span>
  );
}

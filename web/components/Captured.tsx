import { material } from '../lib/material';

/**
 * The pieces taken by each side, shown above and below the board: the bottom strip is the side
 * at the bottom (its captures, at the right), the top strip the other side (at the left).
 * Each strip ends with "+N" when that side is ahead in material.
 */
export default function Captured({ fen, bottom }: { fen: string; bottom: 'w' | 'b' }) {
  const m = material(fen);
  const strip = (side: 'w' | 'b', where: 'top' | 'bottom') => {
    const taken = m[side];
    const lead = side === 'w' ? m.lead : -m.lead;
    const victim = side === 'w' ? 'b' : 'w';
    return (
      <div className={`captured captured-${where}`} aria-label={`${side === 'w' ? 'White' : 'Black'} has taken ${taken.length || 'no'} pieces`}>
        {taken.map((t, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} className={i > 0 && taken[i - 1] !== t ? 'gap' : undefined} src={`/sets/cburnett/${victim}${t.toUpperCase()}.svg`} alt="" />
        ))}
        {lead > 0 && <span>+{lead}</span>}
      </div>
    );
  };
  const top = bottom === 'w' ? 'b' : 'w';
  return (
    <>
      {strip(top, 'top')}
      {strip(bottom, 'bottom')}
    </>
  );
}

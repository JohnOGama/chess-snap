/** A small still board for previews (home tiles): the position from a FEN, no moves, no engine. */
export default function MiniBoard({ fen, flip = false }: { fen: string; flip?: boolean }) {
  // Expand the FEN's placement into 64 squares, a8 first ("" for empty).
  const squares = fen
    .split(' ')[0]
    .split('/')
    .flatMap((row) => [...row].flatMap((c) => (/\d/.test(c) ? Array<string>(+c).fill('') : [c])));
  const shown = flip ? [...squares].reverse() : squares;
  return (
    <div className="mini-board" aria-hidden>
      {shown.map((p, i) => (
        <span key={i} className={(Math.floor(i / 8) + i) % 2 ? 'dark' : undefined}>
          {p && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/sets/cburnett/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}.svg`} alt="" />
          )}
        </span>
      ))}
    </div>
  );
}

/**
 * Shown over the puzzle trail while the puzzles download, the 3D code loads, or the first frame is
 * drawn, and over the stage while a rail page opens: a piece hopping in place. With `done` it fades out.
 */
export default function TrailLoading({ piece = 'wP', done = false, label = 'Loading puzzles…' }: { piece?: string; done?: boolean; label?: string }) {
  return (
    <div className={`trail-loading${done ? ' done' : ''}`} role="status" aria-hidden={done}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/sets/cburnett/${piece}.svg`} alt="" />
      <i />
      <span>{label}</span>
    </div>
  );
}

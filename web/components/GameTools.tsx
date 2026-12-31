import { useEffect } from 'react';
import { useFloating } from '../lib/useFloating';
import ToolIcon from './ToolIcon';

/**
 * The tools at the foot of the game panel, shared by Game and OnlineGame: a grip that floats them
 * anywhere on screen (useFloating), the main actions (`main`), Start/Prev/Next/End through the moves
 * (arrow keys too), then the icon bar (`children`). `onShow(ply)` shows a position; `total` (one past
 * the last move) is the live game.
 */
export default function GameTools({
  ply,
  total,
  onShow,
  main,
  children,
}: {
  ply: number;
  total: number;
  onShow: (ply: number) => void;
  main: React.ReactNode;
  children: React.ReactNode;
}) {
  const tools = useFloating('game-tools');
  const viewing = ply < total;

  // Left and right arrows step through the moves, like any chess site.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      if (e.key === 'ArrowLeft') onShow(ply - 1);
      else if (e.key === 'ArrowRight') onShow(ply + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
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
      <div className="tool-main">{main}</div>
      {/* Step through the moves: first position, back, forward, back to the game. */}
      <div className="tool-nav" role="toolbar" aria-label="Moves">
        <button title="First position" aria-label="First position" disabled={ply === 0} onClick={() => onShow(0)}>
          <ToolIcon name="start" />
        </button>
        <button title="Previous move (←)" aria-label="Previous move" disabled={ply === 0} onClick={() => onShow(ply - 1)}>
          <ToolIcon name="prev" />
        </button>
        <button title="Next move (→)" aria-label="Next move" disabled={!viewing} onClick={() => onShow(ply + 1)}>
          <ToolIcon name="next" />
        </button>
        <button title="Back to the game" aria-label="Back to the game" disabled={!viewing} onClick={() => onShow(total)}>
          <ToolIcon name="end" />
        </button>
      </div>
      <div className="tool-bar" role="toolbar" aria-label="Game tools">
        {children}
      </div>
    </div>
  );
}

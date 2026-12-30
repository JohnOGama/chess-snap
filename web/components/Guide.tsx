'use client';

import { START, type Pieces } from '../lib/position';

interface Props {
  onNewBoard: (pieces: Pieces) => void;
  disabled?: boolean;
}

/** Start view panel: big buttons to set a board up by hand. */
export default function Guide({ onNewBoard, disabled }: Props) {
  return (
    <>
      <section className="side-section">
        <h3>Set up by hand</h3>
        <div className="big-actions">
          <button disabled={disabled} onClick={() => onNewBoard({ ...START })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="big-icon">
              <img src="/sets/cburnett/wN.svg" alt="" />
            </span>
            <span>
              <b>Starting position</b>
              <span className="note">All 32 pieces, ready to move</span>
            </span>
          </button>
          <button disabled={disabled} onClick={() => onNewBoard({})}>
            <span className="big-icon" />
            <span>
              <b>Empty board</b>
              <span className="note">Place every piece yourself</span>
            </span>
          </button>
        </div>
      </section>
    </>
  );
}

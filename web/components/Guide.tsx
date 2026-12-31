'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { START, type Pieces } from '../lib/position';
import { newGame } from '../lib/useFriends';

interface Props {
  onNewBoard: (pieces: Pieces) => void;
  /** Straight into a game against the computer from the starting position. */
  onPlayComputer: () => void;
  disabled?: boolean;
}

/** Start view panel: start a game at once, or set a board up by hand. */
export default function Guide({ onNewBoard, onPlayComputer, disabled }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // An online game link from the starting position; signed out, sign in first and come back.
  const playFriend = async () => {
    setBusy(true);
    setError(null);
    try {
      const id = await newGame();
      router.push(id ? `/game/${id}` : '/signin?next=/play');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the game.');
      setBusy(false);
    }
  };

  return (
    <>
      <section className="side-section">
        <h3>Play now</h3>
        <div className="big-actions">
          <button disabled={disabled} onClick={onPlayComputer}>
            <span className="big-icon">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sets/cburnett/bK.svg" alt="" />
            </span>
            <span>
              <b>Play the computer</b>
              <span className="note">Four strengths, from casual to best</span>
            </span>
          </button>
          <button disabled={disabled || busy} onClick={playFriend}>
            <span className="big-icon pair">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sets/cburnett/wP.svg" alt="" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/sets/cburnett/bP.svg" alt="" />
            </span>
            <span>
              <b>Play a friend</b>
              <span className="note">Send a link and play online</span>
            </span>
          </button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <section className="side-section">
        <h3>Set up by hand</h3>
        <div className="big-actions">
          <button disabled={disabled} onClick={() => onNewBoard({ ...START })}>
            <span className="big-icon">
              {/* eslint-disable-next-line @next/next/no-img-element */}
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

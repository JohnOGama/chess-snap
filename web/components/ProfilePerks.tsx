import type { ReactNode } from 'react';
import { ratingLevel } from '../lib/rating';

const CROWN = 'M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 10H5L3 8z';

/** The founding member badge and the puzzle rating (left out when undefined), under the name on your profile and a shared one. */
export default function ProfilePerks({ founder, rating, children }: { founder: number | null; rating?: number | null; children?: ReactNode }) {
  return (
    <div className="profile-perks">
      {founder !== null && (
        <span className="founder-badge" title="One of the first people to unlock Chess Snap">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={CROWN} fill="currentColor" />
          </svg>
          Founding member <b>#{founder}</b>
        </span>
      )}
      {rating !== undefined && (
      <span className="rating-chip" title="Goes up when you solve a puzzle, more for harder ones, and down when you miss one">
        <img src={`/sets/cburnett/${rating === null ? 'wP' : ratingLevel(rating).piece}.svg`} alt="" />
        {rating === null ? (
          <>Puzzle rating: solve a puzzle to get one</>
        ) : (
          <>
            Puzzle rating <b>{rating}</b> <span className="muted">· {ratingLevel(rating).name} level</span>
          </>
        )}
      </span>
      )}
      {children}
    </div>
  );
}

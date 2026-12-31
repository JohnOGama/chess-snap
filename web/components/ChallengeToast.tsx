'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { deleteGame, refreshFriends, useFriends } from '../lib/useFriends';
import { useMe } from '../lib/useMe';
import ToolIcon from './ToolIcon';
import Who from './Who';

// Challenges closed with × stay hidden until the page is reloaded.
const hidden = new Set<string>();

/** A card at the bottom right of every app page when a friend challenges you. Signed in only. */
export default function ChallengeToast() {
  const { me } = useMe();
  // Signed out there are no friends: never ask the API (it would answer 401).
  return me?.user ? <Challenge /> : null;
}

/**
 * Accept joins the game and opens it, Decline deletes it, × hides it. Challenges arrive without a push,
 * so friends are read again every 15 s while the tab is visible (ponytail: polling; a push channel if
 * the API ever runs more than one process).
 */
function Challenge() {
  const data = useFriends();
  const router = useRouter();
  const path = usePathname();
  const [, setHiddenCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && refreshFriends(), 15_000);
    return () => clearInterval(timer);
  }, []);

  const c = data?.games.find((g) => g.you === null && g.status === 'waiting' && !hidden.has(g.id) && path !== `/game/${g.id}`);
  if (!c) return null;

  const accept = async () => {
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/games/${c.id}/join`, { method: 'POST' });
    setBusy(false);
    if (r.ok) {
      hidden.add(c.id);
      router.push(`/game/${c.id}`);
    } else {
      setError((await r.json().catch(() => null))?.message ?? 'Could not join the game.');
    }
    refreshFriends();
  };

  return (
    <div className="challenge-toast" role="status" aria-live="polite">
      <Who name={c.opponent} />
      <div className="challenge-what">
        <b>{c.opponent ?? 'A friend'} challenged you</b>
        <span className={error ? 'error small' : 'muted small'}>{error ?? 'A live game, moves on both screens.'}</span>
      </div>
      <button
        className="challenge-close"
        aria-label="Hide this challenge"
        title="Hide"
        onClick={() => {
          hidden.add(c.id);
          setHiddenCount(hidden.size);
        }}
      >
        ×
      </button>
      <div className="challenge-actions">
        <button onClick={() => deleteGame(c.id)}>Decline</button>
        <button className="primary" disabled={busy} onClick={accept}>
          <ToolIcon name="challenge" />
          Accept
        </button>
      </div>
    </div>
  );
}

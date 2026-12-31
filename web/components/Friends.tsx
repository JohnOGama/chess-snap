'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { percent } from '../lib/progress';
import { deleteGame, friendLink, newGame, shareLink, useFriends, type OpenGame } from '../lib/useFriends';
import { useMe } from '../lib/useMe';
import { useProgress } from '../lib/useProgress';
import { FLAME } from './Stats';

/** A round initial for a player, its colour picked from the name so it stays the same. */
export function Who({ name, className }: { name: string | null; className?: string }) {
  const hue = [...(name ?? '?')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span className={`who${className ? ` ${className}` : ''}`} style={{ '--hue': hue } as React.CSSProperties} aria-hidden>
      {name ? name[0].toUpperCase() : '?'}
    </span>
  );
}

/** Sharing links (the button says "Copied" for 2 s) and starting online games. */
function useActions() {
  const router = useRouter();
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const share = async (key: string, url: string, title: string) => {
    if (await shareLink(url, title)) {
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
    }
  };
  const start = async (opponent?: string) => {
    setBusy(true);
    setError(null);
    try {
      const id = await newGame({ opponent });
      if (id) router.push(`/game/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the game.');
    } finally {
      setBusy(false);
    }
  };
  return { copied, share, busy, error, start };
}

/** Friends need an account: shown instead of them when signed out. */
export function FriendsSignIn() {
  return (
    <section className="card">
      <h2>Play with friends</h2>
      <p className="muted">Sign in to add friends, play them online from any device, and compare streaks.</p>
      <Link href="/signin?next=/profile?tab=friends" className="pill dark-solid">Sign in</Link>
    </section>
  );
}

/** Your friend link and a new online game link. */
export function InviteCard() {
  const data = useFriends();
  const { copied, share, busy, error, start } = useActions();
  const link = data ? friendLink(data.code) : '';
  return (
    <section className="card invite-card">
      <div className="invite-row">
        <div>
          <h2>Your friend link</h2>
          <p className="muted">Whoever opens it becomes your friend. Nobody can find you without it.</p>
        </div>
        <div className="link-field">
          <span>{link ? link.replace(/^https?:\/\//, '') : 'Loading your link…'}</span>
          <button className="primary" disabled={!data} onClick={() => share('friend', link, 'Be my friend on Chess Snap')}>
            {copied === 'friend' ? 'Copied' : 'Share'}
          </button>
        </div>
      </div>
      <div className="invite-row">
        <div>
          <h2>Play online</h2>
          <p className="muted">Start a game and send its link. Whoever opens it plays you and becomes your friend.</p>
        </div>
        <button disabled={busy} onClick={() => start()}>
          New game link
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

// Challenges to answer first, then games in play, then your open links.
const rank = (g: OpenGame) => (g.you === null ? 0 : g.status === 'active' ? 1 : 2);

/** Challenges, online games in play and your waiting links. Nothing when there are none. */
export function GamesCard() {
  const data = useFriends();
  const { copied, share } = useActions();
  const games = [...(data?.games ?? [])].sort((a, b) => rank(a) - rank(b));
  if (!games.length) return null;
  return (
    <section className="card">
      <h2>
        Online games <span className="count">{games.length}</span>
      </h2>
      <ul className="game-list">
        {games.map((g) => {
          const invited = g.you === null;
          const waiting = g.status === 'waiting';
          return (
            <li key={g.id} className={invited ? 'invited' : undefined}>
              <Who name={g.opponent} />
              <span className="game-what">
                {invited ? (
                  <b>{g.opponent} challenged you</b>
                ) : waiting ? (
                  <b>{g.opponent ? `Waiting for ${g.opponent}` : 'Open game link'}</b>
                ) : (
                  <b>Playing {g.opponent}</b>
                )}
                <span className="muted small">
                  {invited ? 'Accept to start playing' : waiting ? 'Nobody has joined yet' : 'In progress'}
                </span>
              </span>
              <span className="game-list-actions">
                {waiting && (
                  <button className="game-delete" onClick={() => deleteGame(g.id)}>
                    {invited ? 'Decline' : 'Delete'}
                  </button>
                )}
                {waiting && !invited && (
                  <button onClick={() => share(g.id, `${location.origin}/game/${g.id}`, 'Play me on Chess Snap')}>
                    {copied === g.id ? 'Copied' : 'Share link'}
                  </button>
                )}
                <Link href={`/game/${g.id}`} className={`pill ${invited ? 'dark-solid' : 'light'}`}>
                  {invited ? 'Accept' : 'Open'}
                </Link>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** You and your friends by streak, with your online record against each and a Challenge button. */
export function Leaderboard() {
  const { me } = useMe();
  const data = useFriends();
  const mine = useProgress();
  const { busy, error, start } = useActions();
  // You sit in the leaderboard too, so there is someone to beat.
  const rows = [
    ...(data?.friends ?? []),
    ...(me?.user && mine ? [{ id: 'me', name: me.user.name || 'You', ...mine, record: null }] : []),
  ].sort((a, b) => b.current - a.current || b.best - a.best);

  return (
    <section className="card">
      <h2>Leaderboard</h2>
      {error && <p className="error">{error}</p>}
      {data && !data.friends.length ? (
        <p className="muted">No friends yet. Share your friend link, or send a game link: playing someone adds them.</p>
      ) : (
        <ol className="board-list">
          {rows.map((f, i) => (
            <li key={f.id} className={f.id === 'me' ? 'me' : undefined}>
              <span className={`place${i < 3 && f.current ? ` p${i + 1}` : ''}`}>{i + 1}</span>
              <Who name={f.name} />
              <span className="board-who">
                <b>
                  {f.name}
                  {f.id === 'me' && <span className="you">You</span>}
                </b>
                <span className="muted small">
                  Best {f.best} · {percent(f.mates, f.games)}% checkmates · {f.solved} puzzles
                </span>
              </span>
              <span className={`board-streak${f.current ? ' hot' : ''}`} title={`${f.current} days in a row`}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path fill="currentColor" d={FLAME} />
                </svg>
                {f.current}
              </span>
              <span className="record" title="Your wins, draws and losses against them online">
                {f.record && (
                  <>
                    <i className="w">{f.record.wins}W</i>
                    <i className="d">{f.record.draws}D</i>
                    <i className="l">{f.record.losses}L</i>
                  </>
                )}
              </span>
              <span className="board-action">
                {f.record && (
                  <button disabled={busy} onClick={() => start(f.id)}>
                    Challenge
                  </button>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The overview's friends: faces, how many, your friend link, and a way to the full list. */
export function FriendsCard({ onMore }: { onMore: () => void }) {
  const { me } = useMe();
  const data = useFriends();
  const { copied, share } = useActions();
  if (me && !me.user) {
    return (
      <section className="card friends-card">
        <h2>Friends</h2>
        <p className="muted small">Sign in to add friends and play them online.</p>
        <Link href="/signin?next=/profile?tab=friends" className="pill dark-solid">Sign in</Link>
      </section>
    );
  }
  const friends = data?.friends ?? [];
  return (
    <section className="card friends-card">
      <h2>
        Friends <span className="count">{friends.length}</span>
      </h2>
      {friends.length ? (
        <ul className="faces">
          {friends.slice(0, 10).map((f) => (
            <li key={f.id} title={`${f.name}: ${f.current}-day streak`}>
              <Who name={f.name} />
              <span>{f.name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No friends yet. Send your friend link to add someone.</p>
      )}
      <div className="friends-card-actions">
        <button
          className="primary"
          disabled={!data}
          onClick={() => data && share('friend', friendLink(data.code), 'Be my friend on Chess Snap')}
        >
          {copied === 'friend' ? 'Copied' : 'Share friend link'}
        </button>
        {!!friends.length && <button onClick={onMore}>See all</button>}
      </div>
    </section>
  );
}

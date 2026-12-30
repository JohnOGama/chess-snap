'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { percent } from '../lib/progress';
import { friendLink, newGame, refreshFriends, shareLink, useFriends } from '../lib/useFriends';
import { useMe } from '../lib/useMe';
import { useProgress } from '../lib/useProgress';

/** Friends page: your invite link, challenges and games, and a leaderboard of you and your friends. */
export default function Friends() {
  const { me } = useMe();
  const data = useFriends();
  const mine = useProgress();
  const router = useRouter();
  const [copied, setCopied] = useState<'friend' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Challenges arrive without a push; look again every 15 s while the page is open.
  useEffect(() => {
    const timer = setInterval(refreshFriends, 15_000);
    return () => clearInterval(timer);
  }, []);

  if (me && !me.user) {
    return (
      <div className="shell-page">
        <section className="card-panel shared-missing">
          <h2>Play with friends</h2>
          <p>Sign in to add friends, play them online from any device, and compare streaks.</p>
          <Link href="/signin?next=/friends" className="pill dark-solid">Sign in</Link>
        </section>
      </div>
    );
  }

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

  // You sit in the leaderboard too, so there is someone to beat.
  const rows = [
    ...(data?.friends ?? []),
    ...(me?.user && mine ? [{ id: 'me', name: me.user.name ? `${me.user.name} (you)` : 'You', ...mine, record: null }] : []),
  ].sort((a, b) => b.current - a.current || b.best - a.best);

  return (
    <div className="shell-page">
      <header className="page-head">
        <h1>Friends</h1>
        <p>Add friends with your link, play them live, and see who keeps the longest streak.</p>
      </header>

      <div className="friend-actions">
        <section className="card">
          <h2>Add a friend</h2>
          <p>Whoever opens your link becomes your friend. Nobody can find you without it.</p>
          <button
            className="primary"
            disabled={!data}
            onClick={async () => {
              if (!data) return;
              if (await shareLink(friendLink(data.code), 'Be my friend on Chess Snap')) {
                setCopied('friend');
                setTimeout(() => setCopied(null), 2000);
              }
            }}
          >
            {copied === 'friend' ? 'Link copied' : 'Share my friend link'}
          </button>
        </section>
        <section className="card">
          <h2>Play online</h2>
          <p>Start a game and send the link. Anyone who opens it plays you, and becomes your friend.</p>
          <button className="primary" disabled={busy} onClick={() => start()}>
            New game link
          </button>
        </section>
      </div>
      {error && <p className="error">{error}</p>}

      {!!data?.games.length && (
        <section className="card">
          <h2>Games</h2>
          <ul className="game-list">
            {data.games.map((g) => (
              <li key={g.id}>
                <span>
                  {g.you === null ? (
                    <>
                      <b>{g.opponent}</b> challenged you
                    </>
                  ) : g.status === 'waiting' ? (
                    <>Waiting for {g.opponent ?? 'a friend'} to join</>
                  ) : (
                    <>
                      Playing <b>{g.opponent}</b>
                    </>
                  )}
                </span>
                <Link href={`/game/${g.id}`} className={`pill ${g.you === null ? 'dark-solid' : 'light'}`}>
                  {g.you === null ? 'Accept' : 'Open'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Leaderboard</h2>
        {data && !data.friends.length ? (
          <p>No friends yet. Share your friend link, or send a game link: playing someone adds them.</p>
        ) : (
          <div className="table-wrap">
            <table className="leaderboard">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Player</th>
                  <th>Streak</th>
                  <th>Best</th>
                  <th>Checkmates</th>
                  <th>Puzzles</th>
                  <th>You vs them</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((f, i) => (
                  <tr key={f.id} className={f.id === 'me' ? 'me' : undefined}>
                    <td>{i + 1}</td>
                    <td>
                      <b>{f.name}</b>
                    </td>
                    <td className={f.current ? 'hot' : undefined}>{f.current}</td>
                    <td>{f.best}</td>
                    <td>{percent(f.mates, f.games)}% <span className="muted">of {f.games}</span></td>
                    <td>{f.solved}</td>
                    <td>{f.record ? `${f.record.wins}–${f.record.losses}–${f.record.draws}` : ''}</td>
                    <td>
                      {f.record && (
                        <button disabled={busy} onClick={() => start(f.id)}>
                          Challenge
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small">You vs them: your wins, losses and draws in online games.</p>
      </section>
    </div>
  );
}

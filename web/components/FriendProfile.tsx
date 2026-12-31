'use client';

import Link from 'next/link';
import { useHistory } from '../lib/history';
import { percent } from '../lib/progress';
import { useFriends } from '../lib/useFriends';
import { useMe } from '../lib/useMe';
import BackButton from './BackButton';
import { FriendsSignIn, useActions } from './Friends';
import { HistoryRows } from './History';
import { FLAME } from './Stats';
import ToolIcon from './ToolIcon';
import Who from './Who';

/**
 * A friend's page (`/profile/[id]`): the streak and stats the leaderboard already shows them, your online
 * record against them, your own saved games with them, and Challenge. Only friends: nothing new is shared.
 */
export default function FriendProfile({ id }: { id: string }) {
  const { me } = useMe();
  const data = useFriends();
  const history = useHistory();
  const { busy, error, start } = useActions();

  let body: React.ReactNode = null;
  if (me && !me.user) body = <FriendsSignIn />;
  else if (data) {
    const f = data.friends.find((x) => x.id === id);
    if (!f) {
      body = (
        <section className="card">
          <h2>Not in your friends</h2>
          <p className="muted">Only friends see each other&apos;s stats. Send your friend link to add someone.</p>
          <Link href="/profile?tab=friends" className="pill dark-solid">Go to friends</Link>
        </section>
      );
    } else {
      // Your saved online games against them (your own history, matched by the name they had).
      const games = history.filter((g) => g.kind === 'online' && g.against === f.name);
      body = (
        <>
          <section className="card profile-head">
            <div className="profile-id">
              <Who name={f.name} className="profile-photo" />
              <div className="profile-name">
                <h1>{f.name}</h1>
                <p className="muted small">
                  Friend · {f.games} {f.games === 1 ? 'game' : 'games'} · {f.solved} puzzles solved
                </p>
              </div>
              <button className="primary challenge" disabled={busy} onClick={() => start(f.id)}>
                <ToolIcon name="challenge" />
                Challenge
              </button>
            </div>
            {error && <p className="error">{error}</p>}
          </section>
          <div className="friend-stats">
            <section className="card">
              <span className={`friend-big${f.current ? ' hot' : ''}`}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path fill="currentColor" d={FLAME} />
                </svg>
                {f.current}
              </span>
              <b>Day streak</b>
              <span className="muted small">Best {f.best}</span>
            </section>
            <section className="card">
              <span className="friend-big">{percent(f.mates, f.games)}%</span>
              <b>Checkmates</b>
              <span className="muted small">
                {f.mates} of {f.games} games
              </span>
            </section>
            <section className="card">
              <span className="friend-big">{percent(f.solved, f.puzzles)}%</span>
              <b>Puzzles</b>
              <span className="muted small">
                {f.solved} of {f.puzzles} solved
              </span>
            </section>
            <section className="card">
              <span className="record friend-big">
                <i className="w">{f.record.wins}W</i>
                <i className="d">{f.record.draws}D</i>
                <i className="l">{f.record.losses}L</i>
              </span>
              <b>Against you</b>
              <span className="muted small">Online games</span>
            </section>
          </div>
          <section className="card recent-card">
            <h2>
              Your games with {f.name} <span className="count">{games.length}</span>
            </h2>
            {games.length ? (
              <HistoryRows games={games.slice(0, 10)} date />
            ) : (
              <p className="muted small">No games together yet. Challenge them to play one.</p>
            )}
          </section>
        </>
      );
    }
  }

  return (
    <div className="shell-page">
      <div className="profile">
        <BackButton />
        {body}
      </div>
    </div>
  );
}

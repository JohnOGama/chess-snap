'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useHistory } from '../lib/history';
import { refreshFriends, useFriends } from '../lib/useFriends';
import { useMe } from '../lib/useMe';
import { useProgress } from '../lib/useProgress';
import { FriendsCard, FriendsSignIn, GamesCard, InviteCard, Leaderboard } from './Friends';
import { HistoryList, HistoryRows, NoGames } from './History';
import { BadgesCard, DaysCard, LevelsCard, StreakCard } from './Stats';
import Who from './Who';

const TABS = { overview: 'Overview', games: 'Games', stats: 'Stats', friends: 'Friends' } as const;
type Tab = keyof typeof TABS;

/** You at a glance: who you are, then your games, stats and friends, one tab each. */
export default function Profile({ tab: asked }: { tab?: string }) {
  const { me } = useMe();
  const friends = useFriends();
  const progress = useProgress();
  const games = useHistory();
  const [tab, setTab] = useState<Tab>(asked && asked in TABS ? (asked as Tab) : 'overview');
  const signedIn = !!me?.user;

  // Challenges arrive without a push; look again every 15 s while the profile is open.
  useEffect(() => {
    if (!signedIn) return;
    const timer = setInterval(refreshFriends, 15_000);
    return () => clearInterval(timer);
  }, [signedIn]);

  /** Tabs switch at once; the address follows so a refresh or Back keeps the tab. */
  const go = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, '', t === 'overview' ? '/profile' : `/profile?tab=${t}`);
    document.querySelector('.shell-page')?.scrollTo({ top: 0 });
  };

  const user = me?.user;
  const name = user ? user.name || user.email.split('@')[0] : 'Guest';
  const facts = user
    ? [
        `Joined ${new Date(user.joined).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`,
        friends && `${friends.friends.length} ${friends.friends.length === 1 ? 'friend' : 'friends'}`,
        `${games.length} ${games.length === 1 ? 'game' : 'games'}`,
        progress && `Best streak ${progress.best}`,
      ]
    : ['Your games and stats are kept in this browser. Sign in to keep them on every device and add friends.'];

  return (
    <div className="shell-page">
      <div className="profile">
        <section className="card profile-head">
          <div className="profile-id">
            {user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="profile-photo" src={user.image} alt="" referrerPolicy="no-referrer" />
            ) : (
              <Who name={user ? name : null} className="profile-photo" />
            )}
            <div className="profile-name">
              <h1>
                {name}
                {me?.pro && <span className="pro-chip">Pro</span>}
              </h1>
              <p className="muted small">{facts.filter(Boolean).join(' · ')}</p>
            </div>
            {me &&
              (user ? (
                <Link href="/account" className="pill light">Account</Link>
              ) : (
                <Link href="/signin?next=/profile" className="pill dark-solid">Sign in</Link>
              ))}
          </div>
          <div className="profile-tabs" role="tablist" aria-label="Profile">
            {(Object.keys(TABS) as Tab[]).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => go(t)}>
                {TABS[t]}
              </button>
            ))}
          </div>
        </section>

        {tab === 'overview' && (
          <div className="profile-grid">
            <div>
              {signedIn && <GamesCard />}
              <StreakCard />
              {games.length ? (
                <section className="card recent-card">
                  <h2>
                    Recent games <span className="count">{games.length}</span>
                  </h2>
                  <HistoryRows games={games.slice(0, 6)} date />
                  {games.length > 6 && <button onClick={() => go('games')}>See all games</button>}
                </section>
              ) : (
                <NoGames />
              )}
            </div>
            <div>
              <DaysCard />
              <FriendsCard onMore={() => go('friends')} />
            </div>
          </div>
        )}

        {tab === 'games' && <HistoryList />}

        {tab === 'stats' && (
          <>
            <div className="stats-top">
              <StreakCard />
              <DaysCard />
            </div>
            <LevelsCard />
            <BadgesCard />
          </>
        )}

        {tab === 'friends' &&
          (me && !signedIn ? (
            <FriendsSignIn />
          ) : (
            <>
              <InviteCard />
              <GamesCard />
              <Leaderboard />
            </>
          ))}
      </div>
    </div>
  );
}

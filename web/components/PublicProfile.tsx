'use client';

import Link from 'next/link';
import ProfilePerks from './ProfilePerks';
import { useEffect, useState } from 'react';
import { useMe } from '../lib/useMe';
import { ChallengesView, DaysView, StreakView, type StreakStats } from './Stats';
import Who from './Who';

interface Shared {
  name: string;
  image: string | null;
  joined: string;
  /** Founding member number, only while their unlock is active. */
  founder: number | null;
  streak: StreakStats;
  /** When games were finished, last 65 days. */
  played: number[];
  challenges: { fen: string; result: string; at: number }[];
}

/** A profile someone shared (`/profile/<id>`), laid out like your own, from `GET /api/profile/:id`. Open to anyone. */
export default function PublicProfile({ id }: { id: string }) {
  const { me } = useMe();
  const [p, setP] = useState<Shared | null | 'missing'>(null);
  useEffect(() => {
    fetch(`/api/profile/${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : 'missing'))
      .then(setP)
      .catch(() => setP('missing'));
  }, [id]);

  if (!p) return null;
  if (p === 'missing')
    return (
      <div className="shell-page">
        <section className="card">
          <h2>There is no profile at this link</h2>
          <p className="muted">The link may have been cut short when it was copied. Ask for it again.</p>
          <Link href="/" className="pill dark-solid">Open the board</Link>
        </section>
      </div>
    );

  const s = p.streak;
  const note = s.current ? `${s.current} ${s.current === 1 ? 'day' : 'days'} in a row. Best ${s.best}.` : `No streak right now. Best ${s.best}.`;
  return (
    <div className="shell-page my-profile">
      <header className="public-head">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image ? <img src={p.image} alt="" referrerPolicy="no-referrer" /> : <Who name={p.name} />}
        <div>
          <h1>{p.name}</h1>
          <span className="muted small">On Chess Snap since {new Date(p.joined).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
        </div>
      </header>
      <ProfilePerks founder={p.founder} rating={p.streak.puzzleRating} />
      <div className="stats-top">
        <StreakView s={s} note={note} />
        <DaysView at={p.played} />
      </div>
      <ChallengesView games={p.challenges.map((g) => ({ ...g, kind: 'computer' }))} />
      {me && !me.user && (
        <p className="public-cta">
          Saw a chess puzzle? <Link href="/">Snap it and find the answer</Link>.
        </p>
      )}
    </div>
  );
}

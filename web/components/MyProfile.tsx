'use client';

import Link from 'next/link';
import { useState } from 'react';
import ToolIcon from './ToolIcon';
import { fullPlan, useMe } from '../lib/useMe';
import { UNLOCK } from '../lib/site';
import { ChallengesCard, DaysCard, StreakCard, useStreak } from './Stats';
import ProfilePerks from './ProfilePerks';

/** /profile: your screenshot challenges, puzzles and day streak. Signed in only, since it reads the account. */
export default function MyProfile() {
  const { me } = useMe();
  const [copied, setCopied] = useState(false);
  const rating = useStreak().puzzleRating;
  if (!me) return null;
  if (!me.user)
    return (
      <div className="shell-page">
        <section className="card">
          <h2>Sign in to see your progress</h2>
          <p className="muted">Your challenges, puzzles and day streak are kept with your account, on every device.</p>
          <Link href="/signin?next=/profile" className="pill dark-solid">Sign in</Link>
        </section>
      </div>
    );
  if (!fullPlan(me.plan))
    return (
      <div className="shell-page">
        <section className="card">
          <h2>Your profile is part of the unlock</h2>
          <p className="muted">
            Your free trial has ended. Unlock Chess Snap once for {UNLOCK.price} to get your profile back: your screenshot
            challenges, day streak and stats, and a link to share them. Nothing was deleted.
          </p>
          <Link href="/pricing" className="pill dark-solid">Unlock for {UNLOCK.price}</Link>
        </section>
      </div>
    );
  const name = me.user.name || me.user.email.split('@')[0];
  return (
    <div className="shell-page my-profile">
      <div className="profile-top">
        <h1>Hi, {name}</h1>
        {/* Always copies (no share sheet), so "Copied" is true. */}
        <button
          className={copied ? 'share-pill copied' : 'share-pill'}
          title="Copy a link anyone can open to see your streak and stats (not your email or games)"
          onClick={async () => {
            const url = `${location.origin}/profile/${me.user!.id}`;
            // The clipboard can be refused (permissions, old browsers): then show the link to copy by hand.
            if (!(await navigator.clipboard?.writeText(url).then(() => true, () => false))) return void prompt('Copy your profile link', url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          <span aria-live="polite">{copied ? 'Copied' : 'Share'}</span>
          <ToolIcon name={copied ? 'check' : 'chevron'} />
        </button>
      </div>
      <ProfilePerks founder={me.founder} rating={rating}>
        {/* The designed card for a Facebook post (1080 square); the same look is the link preview of the profile. */}
        <a className="pill light card-download" href={`/profile/${me.user.id}/card`} download="chess-snap-card.png">
          <ToolIcon name="share" />
          Facebook card
        </a>
      </ProfilePerks>
      <div className="stats-top">
        <StreakCard />
        <DaysCard />
      </div>
      <ChallengesCard />
    </div>
  );
}

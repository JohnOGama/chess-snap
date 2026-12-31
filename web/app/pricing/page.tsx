'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import PageNav from '../../components/PageNav';
import ProfilePerks from '../../components/ProfilePerks';
import TestModeBanner from '../../components/TestModeBanner';
import ToolIcon from '../../components/ToolIcon';
import { authClient } from '../../lib/auth-client';
import { UNLOCK } from '../../lib/site';
import { daysLeft, useMe } from '../../lib/useMe';

/** One-time unlock; the slug matches the Polar product in api/src/auth/auth.ts. */
const SLUG = 'unlock';

/** Plan comparison. Numbers must match FREE_SCREENSHOTS, FREE_PUZZLES and LIMITS in the API. */
const ROWS: [string, string, string, string][] = [
  ['Screenshots a day', '3', '30', 'No limit'],
  ['Puzzles a day', '5', '100', 'No limit'],
  ['vs Computer and Create a puzzle', 'yes', 'yes', 'yes'],
  ['Progress saved on every device', '', 'yes', 'yes'],
  ['Your profile and a link to share it', '', 'yes', 'yes'],
  ['Puzzle rating', '', 'yes', 'yes'],
  ['Facebook profile card', '', 'yes', 'yes'],
  ['Founding member badge, numbered', '', '', 'yes'],
];

const FAQ: [string, string][] = [
  ['Is it a subscription?', `No. You pay ${UNLOCK.price} once and it stays unlocked. Nothing renews and nothing is charged again.`],
  ['What happens when the trial ends?', 'Your account goes back to 3 screenshots and 5 puzzles a day, and your profile is hidden until you unlock. Nothing is deleted: unlock any time and it is all there.'],
  ['What is the founding member number?', 'The order you unlocked in. The first person to unlock is #1. It is yours for good and shows on your profile and your Facebook card.'],
  ['How do I pay?', 'Checkout is run by Polar, our Merchant of Record, which takes cards and sends the receipt. We never see your card.'],
  ['Can I get my money back?', 'Yes. Ask within 14 days of paying and we refund it in full, no questions.'],
];

export default function Pricing() {
  const { me } = useMe();
  const [error, setError] = useState<string | null>(null);

  // The unlock belongs to an account: signed out, the button signs you in first and comes back with
  // ?plan=unlock, which continues to checkout on its own.
  async function unlock() {
    setError(null);
    if (!me?.user) {
      window.location.href = `/signin?next=${encodeURIComponent('/pricing?plan=unlock')}`;
      return;
    }
    const { error } = await authClient.checkout({ slug: SLUG });
    if (error) setError(error.message ?? 'Checkout is not available right now. Try again in a minute.');
  }

  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !me || !new URLSearchParams(window.location.search).has('plan')) return;
    resumed.current = true;
    window.history.replaceState(null, '', '/pricing');
    if (me.user && !me.pro) unlock();
  });

  const plan = me?.plan;
  const unlockButton = me?.pro ? (
    <Link href="/account" className="pill light">You've unlocked it{me.founder ? `, founding member #${me.founder}` : ''}</Link>
  ) : (
    <button className="primary" onClick={() => unlock()}>
      {me && !me.user ? 'Sign in to unlock' : `Unlock for ${UNLOCK.price}`}
    </button>
  );

  return (
    <main className="app pricing">
      <TestModeBanner />
      <PageNav />

      <header className="pricing-head">
        <h2 className="page-title">Unlock Chess Snap</h2>
        <p>
          Pay once, <b>{UNLOCK.price}</b>. No subscription. Read every screenshot and solve every puzzle without daily
          limits, and get a profile worth showing off.
        </p>
      </header>

      <div className="plans pricing-plans">
        <section className="card-panel">
          <h3>Free</h3>
          <p className="price">₱0</p>
          <p className="muted small">No account needed.</p>
          <ul>
            <li>3 screenshots a day</li>
            <li>5 puzzles a day</li>
            <li>vs Computer and Create a puzzle</li>
          </ul>
          {plan === 'anon' || plan === 'free' ? <span className="plan-now">Your plan now</span> : <Link href="/" className="pill light">Open the app</Link>}
        </section>

        <section className="card-panel">
          <h3>Free trial</h3>
          <p className="price">
            {UNLOCK.trialDays} days <span className="muted">free</span>
          </p>
          <p className="muted small">Starts when you sign in. No card needed.</p>
          <ul>
            <li>Everything in Unlocked except the founding badge</li>
            <li>Then back to Free, unless you unlock</li>
          </ul>
          {plan === 'trial' && me?.trialUntil ? (
            <span className="plan-now">Your plan now: {daysLeft(me.trialUntil)} {daysLeft(me.trialUntil) === 1 ? 'day' : 'days'} left</span>
          ) : plan === 'anon' ? (
            <Link href="/signin?next=/pricing" className="pill light">Start free trial</Link>
          ) : (
            <span className="plan-now muted">{plan === 'pro' ? 'Included' : 'Used'}</span>
          )}
        </section>

        <section className="card-panel plan-best">
          <span className="plan-tag">Best value</span>
          <h3>Unlocked</h3>
          <p className="price">
            {UNLOCK.price} <span className="muted">once</span>
          </p>
          <p className="muted small">Keep it for good.</p>
          <ul>
            <li>Screenshots and puzzles without daily limits</li>
            <li>Your profile with your puzzle rating</li>
            <li>A card to post on Facebook</li>
            <li>A numbered founding member badge</li>
          </ul>
          {unlockButton}
        </section>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <h3 className="pricing-section">What you get</h3>
      <div className="perk-grid">
        <section className="card-panel perk">
          <div className="perk-show">
            <ProfilePerks founder={37} />
          </div>
          <h4>Founding member badge</h4>
          <p className="muted">Numbered in the order people unlock. Early players get the small numbers, and it is yours for good.</p>
        </section>
        <section className="card-panel perk">
          <div className="perk-show">
            <ProfilePerks founder={null} rating={1243} />
          </div>
          <h4>Puzzle rating</h4>
          <p className="muted">Goes up with every puzzle you solve, more for harder ones. See your level from Pawn to Queen.</p>
        </section>
        <section className="card-panel perk perk-card">
          {/* A sample card: the real one is drawn from your own profile. */}
          <img src="/examples/profile-card.png" alt="A sample profile card: Maria Santos, founding member #37, puzzle rating 1243, 12-day streak" />
          <h4>Facebook profile card</h4>
          <p className="muted">Download it from your profile and post it. Your profile link shows the same card when you share it.</p>
        </section>
        <section className="card-panel perk">
          <div className="perk-show">
            <span className="limit-demo">
              <s>3 a day</s>
              <b>No limit</b>
            </span>
          </div>
          <h4>No daily limits</h4>
          <p className="muted">Snap every chess challenge you see on Facebook and play every puzzle on the trail, as many as you like.</p>
        </section>
      </div>

      <h3 className="pricing-section">Compare</h3>
      <div className="card-panel compare-wrap">
        <table className="compare">
          <thead>
            <tr>
              <th />
              <th>Free</th>
              <th>Trial</th>
              <th>Unlocked</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, ...cells]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cells.map((c, i) => (
                  <td key={i}>{c === 'yes' ? <ToolIcon name="check" /> : c === '' ? <span className="muted" aria-label="Not included">–</span> : c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="pricing-section">Questions</h3>
      <div className="faq">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card-panel">
            <summary>{q}</summary>
            <p className="muted">{a}</p>
          </details>
        ))}
      </div>

      <div className="pricing-end">
        {unlockButton}
        <p className="muted small">
          Payments are handled by Polar. We never see your card. <a href="/refunds">14-day refund</a> ·{' '}
          <a href="/terms">Terms</a>
        </p>
      </div>
    </main>
  );
}

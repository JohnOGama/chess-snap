'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import PageNav from '../../components/PageNav';
import TestModeBanner from '../../components/TestModeBanner';
import { authClient } from '../../lib/auth-client';
import { useMe } from '../../lib/useMe';

/** Pro is one monthly plan; the price must match the Polar product (in PHP). */
const PRO = { slug: 'pro-monthly', price: '₱99', per: 'a month' };

export default function Pricing() {
  const { me } = useMe();
  const [error, setError] = useState<string | null>(null);

  // Trying the app needs no account; paying does, since Pro belongs to an account. Signed out, Go Pro signs
  // you in first and comes back with ?plan=monthly, which continues to checkout on its own.
  async function goPro() {
    setError(null);
    if (!me?.user) {
      window.location.href = `/signin?next=${encodeURIComponent('/pricing?plan=monthly')}`;
      return;
    }
    const { error } = await authClient.checkout({ slug: PRO.slug });
    if (error) setError(error.message ?? 'Checkout is not available right now.');
  }

  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !me || !new URLSearchParams(window.location.search).has('plan')) return;
    resumed.current = true;
    window.history.replaceState(null, '', '/pricing');
    if (me.user && !me.pro) goPro();
  });

  return (
    <main className="app">
      <TestModeBanner />
      <PageNav />
      <h2 className="page-title">Pricing</h2>
      <div className="plans">
        <section className="card-panel">
          <h3>Free</h3>
          <p className="price">₱0</p>
          <ul>
            <li>3 screenshots a day</li>
            <li>Edit any position</li>
            <li>Play the computer, any strength</li>
            <li>No account needed to try it</li>
          </ul>
          <Link href="/" className="pill light">Open the app</Link>
        </section>
        <section className="card-panel">
          <h3>Pro</h3>
          <p className="price">
            {PRO.price} <span className="muted">{PRO.per}</span>
          </p>
          <ul>
            <li>Unlimited screenshots</li>
            <li>Everything in Free</li>
            <li>Cancel any time, keep Pro until the month ends</li>
          </ul>
          {me?.pro ? (
            <Link href="/account" className="pill light">You're on Pro</Link>
          ) : (
            <button className="primary" onClick={() => goPro()}>{me && !me.user ? 'Sign in to go Pro' : 'Go Pro'}</button>
          )}
        </section>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="muted small">
        Payments are handled by Polar. We never see your card. <a href="/refunds">14-day refund</a> ·{' '}
        <a href="/terms">Terms</a>
      </p>
    </main>
  );
}

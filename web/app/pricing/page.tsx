'use client';

import Link from 'next/link';
import { useState } from 'react';
import PageNav from '../../components/PageNav';
import TestModeBanner from '../../components/TestModeBanner';
import { authClient } from '../../lib/auth-client';
import { useMe } from '../../lib/useMe';

const PLANS = {
  monthly: { slug: 'pro-monthly', price: '₱319', per: 'a month' },
  yearly: { slug: 'pro-yearly', price: '₱1,919', per: 'a year' },
};

export default function Pricing() {
  const { me } = useMe();
  const [period, setPeriod] = useState<keyof typeof PLANS>('yearly');
  const [error, setError] = useState<string | null>(null);
  const plan = PLANS[period];

  async function goPro() {
    setError(null);
    if (!me?.user) {
      window.location.href = '/signin?next=/pricing';
      return;
    }
    const { error } = await authClient.checkout({ slug: plan.slug });
    if (error) setError(error.message ?? 'Checkout is not available right now.');
  }

  return (
    <main className="app">
      <TestModeBanner />
      <PageNav />
      <h2 className="page-title">Pricing</h2>
      <div className="row period" role="group" aria-label="Billing period">
        <button aria-pressed={period === 'monthly'} onClick={() => setPeriod('monthly')}>Monthly</button>
        <button aria-pressed={period === 'yearly'} onClick={() => setPeriod('yearly')}>Yearly, save 50%</button>
      </div>
      <div className="plans">
        <section className="card-panel">
          <h3>Free</h3>
          <p className="price">₱0</p>
          <ul>
            <li>3 screenshots a day</li>
            <li>Edit any position</li>
            <li>Play the computer, any strength</li>
            <li>No account needed</li>
          </ul>
          <Link href="/play" className="pill light">Open the app</Link>
        </section>
        <section className="card-panel">
          <h3>Pro</h3>
          <p className="price">
            {plan.price} <span className="muted">{plan.per}</span>
          </p>
          <ul>
            <li>Unlimited screenshots</li>
            <li>Everything in Free</li>
            <li>Cancel any time, keep Pro until the period ends</li>
          </ul>
          {me?.pro ? (
            <Link href="/account" className="pill light">You're on Pro</Link>
          ) : (
            <button className="primary" onClick={goPro}>Go Pro</button>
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

'use client';

import { useEffect, useState } from 'react';
import PageNav from '../../components/PageNav';
import { authClient } from '../../lib/auth-client';
import { UNLOCK } from '../../lib/site';

export default function SignIn() {
  const [next, setNext] = useState('/');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get('next');
    // Only same-site paths, never another site.
    if (n?.startsWith('/') && !n.startsWith('//')) setNext(n);
  }, []);

  return (
    <main className="app narrow">
      <PageNav />
      <section className="card-panel">
        <h2>Sign in</h2>
        <p className="muted">An account saves your progress on every device. You can play without one. No password: we email you a link.</p>
        <div className="trial-note">
          <b>New here? Your first {UNLOCK.trialDays} days are free.</b>
          <ul>
            <li>Screenshots and puzzles without the daily limits</li>
            <li>Your profile: puzzle rating, challenges, day streak, and a card to post on Facebook</li>
          </ul>
          <p className="muted small">
            After that it's 3 screenshots and 5 puzzles a day, or unlock it all once for {UNLOCK.price}. No card needed now.
          </p>
        </div>
        {/* Google sign-in is paused: the API still supports it when GOOGLE_CLIENT_ID is set, the button is gone. */}
        {sent ? (
          <p role="status">Check your email for a sign-in link.</p>
        ) : (
          <form
            className="email-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(null);
              const { error } = await authClient.signIn.magicLink({ email, callbackURL: next });
              setBusy(false);
              if (error) setError(error.message ?? 'Could not send the link. Try again.');
              else setSent(true);
            }}
          >
            <input
              type="email"
              required
              placeholder="you@example.com"
              aria-label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Sending…' : 'Email me a sign-in link'}
            </button>
          </form>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}

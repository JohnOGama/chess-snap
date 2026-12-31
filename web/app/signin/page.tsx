'use client';

import { useEffect, useState } from 'react';
import PageNav from '../../components/PageNav';
import { authClient } from '../../lib/auth-client';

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
        <p className="muted">An account saves your progress and your Pro plan on every device. You can play without one. No password.</p>
        <button
          className="primary wide"
          onClick={async () => {
            setError(null);
            const { error } = await authClient.signIn.social({ provider: 'google', callbackURL: next });
            if (error) setError(error.message ?? 'Google sign-in is not available right now.');
          }}
        >
          Continue with Google
        </button>
        <div className="or">or</div>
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
            <button type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Email me a sign-in link'}
            </button>
          </form>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}

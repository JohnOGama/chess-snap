'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import PageNav from '../../components/PageNav';
import { authClient } from '../../lib/auth-client';
import { UNLOCK } from '../../lib/site';
import { useMe, type Me } from '../../lib/useMe';
import { signOutDevice, signOutOthers, useSessions } from '../../lib/useSessions';
import FooterLinks from '../../components/FooterLinks';

const date = (d: string | Date) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/** The Plan row: unlocked, on the trial (until when), or free after it. */
function plan(me: Me) {
  if (me.pro) return 'Unlocked';
  if (me.plan === 'trial' && me.trialUntil) return `Free trial until ${date(me.trialUntil)}`;
  return `Free: ${me.limits.screenshot} screenshots a day`;
}

/** "Chrome on Windows" from a user agent, good enough to tell devices apart. */
function device(ua?: string | null) {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} on ${os}` : browser;
}

export default function Account() {
  const { me, refresh } = useMe();
  const { sessions } = useSessions();
  const [justBought, setJustBought] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('checkout') === 'success') {
      setJustBought(true);
      refresh(true);
    }
  }, [refresh]);

  if (me && !me.user) {
    return (
      <main className="app narrow">
        <PageNav />
        <section className="card-panel">
          <h2>Account</h2>
          <p>You're not signed in.</p>
          <Link href="/signin?next=/account" className="pill light">Sign in</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="app narrow">
      <PageNav />
      {justBought && me?.pro && <p className="notice" role="status">Chess Snap is unlocked. Thanks for supporting it.</p>}
      <section className="card-panel">
        <h2>Account</h2>
        <dl className="facts">
          <dt>Email</dt>
          <dd>{me?.user?.email ?? '…'}</dd>
          <dt>Plan</dt>
          <dd>{me ? plan(me) : '…'}</dd>
          <dt>Today</dt>
          <dd>
            {me ? `${me.usage.screenshot} screenshot${me.usage.screenshot === 1 ? "" : "s"} read` : "…"}
          </dd>
        </dl>
        <div className="row">
          {me?.pro ? (
            <button
              onClick={async () => {
                setPortalError(null);
                const { error } = await authClient.customer.portal();
                if (error) setPortalError(error.message ?? 'Could not open your receipts. Try again.');
              }}
            >
              Receipts
            </button>
          ) : me ? (
            <Link href="/pricing" className="pill dark-solid">Unlock for {UNLOCK.price}</Link>
          ) : null}
        </div>
        {portalError && <p className="error" role="alert">{portalError}</p>}
      </section>

      <section className="card-panel">
        <h3>Signed-in devices</h3>
        <ul className="sessions">
          {sessions.map((s) => (
            <li key={s.id}>
              <span>
                {device(s.userAgent)}
                <span className="muted"> · since {date(s.createdAt)}</span>
                {s.current && <span className="muted"> · this device</span>}
              </span>
              {!s.current && (
                <button disabled={!s.token} onClick={() => signOutDevice(s)}>
                  Sign out
                </button>
              )}
            </li>
          ))}
        </ul>
        {sessions.length > 1 && (
          <button onClick={signOutOthers}>
            Sign out everywhere else
          </button>
        )}
      </section>

      <footer className="app-foot">
        Computer moves by Stockfish (GPLv3). Puzzles from the Lichess puzzle database (CC0). <FooterLinks />
      </footer>
    </main>
  );
}

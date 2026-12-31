'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { authClient } from '../lib/auth-client';
import { clearAllCaches } from '../lib/cache';
import { useMe } from '../lib/useMe';
import { AppCredits } from './FooterLinks';

/** Signs out on this device, clears every cache so the next person sees nothing, and goes home. */
export async function signOut() {
  await authClient.signOut();
  clearAllCaches();
  window.location.href = '/';
}

/** "Sign in", or the user's initial with a small menu. */
export default function AccountMenu() {
  const { me } = useMe();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  // Same size as the avatar, so the nav does not shift while the first answer loads.
  if (!me) return <span className="account-placeholder" aria-hidden />;
  if (!me.user) return <Link href="/signin">Sign in</Link>;

  const initial = (me.user.name || me.user.email).trim()[0]?.toUpperCase() ?? '?';
  return (
    <span className="account-menu" ref={ref}>
      {me.pro && <span className="pro-chip">Pro</span>}
      <button className="avatar" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}>
        {initial}
      </button>
      {open && (
        <span className="account-pop" role="menu">
          <span className="account-email">{me.user.email}</span>
          <Link href="/account" role="menuitem">Account</Link>
          {!me.pro && <Link href="/pricing" role="menuitem">Go Pro</Link>}
          <button role="menuitem" onClick={signOut}>
            Sign out
          </button>
          <AppCredits />
        </span>
      )}
    </span>
  );
}

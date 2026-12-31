'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { refreshFriends } from '../lib/useFriends';
import { useMe } from '../lib/useMe';

/** Opened from someone's friend link: signs you in if needed, then adds them. */
export default function AddFriend({ code }: { code: string }) {
  const { me } = useMe();
  const [state, setState] = useState<{ name?: string; error?: string } | null>(null);

  useEffect(() => {
    if (!me?.user || state) return;
    fetch(`/api/friends/add/${encodeURIComponent(code)}`, { method: 'POST' }).then(async (r) => {
      const body = await r.json().catch(() => null);
      setState(r.ok ? { name: body.friend.name } : { error: body?.message ?? 'Could not add this friend.' });
      refreshFriends();
    });
  }, [me?.user, code, state]);

  return (
    <div className="shell-page">
      <section className="card-panel shared-missing">
        {me && !me.user ? (
          <>
            <h2>Someone wants to be your friend</h2>
            <p>Sign in to accept. Friends can play each other online and compare streaks.</p>
            <Link href={`/signin?next=/friends/add/${code}`} className="pill dark-solid">Sign in to accept</Link>
          </>
        ) : state?.name ? (
          <>
            <h2>You and {state.name} are now friends</h2>
            <p>Challenge them from your friends list.</p>
            <Link href="/profile?tab=friends" className="pill dark-solid">Go to friends</Link>
          </>
        ) : state?.error ? (
          <>
            <h2>{state.error}</h2>
            <Link href="/profile?tab=friends" className="pill dark-solid">Go to friends</Link>
          </>
        ) : (
          <h2>Adding your friend…</h2>
        )}
      </section>
    </div>
  );
}

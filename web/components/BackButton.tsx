'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Pages seen in this tab since the last full load. Survives client-side navigation (module scope).
const seen: string[] = [];

/**
 * Goes back one step. With `onBack`, a view inside the page handles it (e.g. game → editor).
 * Otherwise: the previous page on this site, or home when the visitor arrived from elsewhere.
 */
export default function BackButton({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (seen.at(-1) !== path) seen.push(path);
  }, [path]);

  function back() {
    if (onBack) return onBack();
    const fromHere = seen.length > 1 || (document.referrer && new URL(document.referrer).origin === location.origin);
    if (fromHere && history.length > 1) router.back();
    else router.push('/');
  }

  return (
    <button type="button" className="back" onClick={back}>
      <span aria-hidden>←</span> Back
    </button>
  );
}

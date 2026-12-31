'use client';

import { useMe } from '../lib/useMe';

/** Says payments are not real and gives the test card, while the API's Polar runs in sandbox (`testMode` from /api/me). */
export default function TestModeBanner() {
  const { me } = useMe();
  if (!me?.testMode) return null;
  return (
    <p className="test-banner" role="note">
      <b>Test mode:</b> payments are not real. To try the unlock, pay with the card <span className="test-card">4242 4242 4242 4242</span>, any future date and any CVC.
    </p>
  );
}

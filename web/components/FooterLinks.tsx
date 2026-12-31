import Link from 'next/link';
import { SITE } from '../lib/site';

export default function FooterLinks() {
  return (
    <span className="foot-links">
      <Link href="/terms">Terms</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/licenses">Licences</Link>
      {SITE.support && <a href={SITE.support} target="_blank" rel="noreferrer">Support Chess Snap</a>}
      <a href={`mailto:${SITE.contact}?subject=${encodeURIComponent('Chess Snap feature request')}`}>Request a feature</a>
    </span>
  );
}

/** Legal links and credits for app screens, which have no footer (Stockfish is GPLv3: keep the credit and Licences). */
export function AppCredits() {
  return (
    <span className="account-legal">
      <FooterLinks />
      <small>Computer moves by Stockfish (GPLv3). Puzzles from the Lichess puzzle database (CC0).</small>
    </span>
  );
}

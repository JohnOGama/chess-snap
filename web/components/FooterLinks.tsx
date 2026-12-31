import Link from 'next/link';

export default function FooterLinks() {
  return (
    <span className="foot-links">
      <Link href="/pricing">Pricing</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/refunds">Refunds</Link>
      <Link href="/licenses">Licences</Link>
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

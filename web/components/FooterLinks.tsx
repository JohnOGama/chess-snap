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

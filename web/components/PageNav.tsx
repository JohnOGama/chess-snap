import Link from 'next/link';
import AccountMenu from './AccountMenu';
import BackButton from './BackButton';

export default function PageNav() {
  return (
    <>
      <nav className="app-nav">
        <Link href="/" className="brand">
          <span className="mark" aria-hidden>♞</span>
          Chess Snap
        </Link>
        <span className="nav-links">
          <Link href="/puzzles">Puzzles</Link>
          <Link href="/pricing">Pricing</Link>
          <AccountMenu />
        </span>
      </nav>
      <BackButton />
    </>
  );
}

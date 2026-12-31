import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found · Chess Snap' };

/**
 * Any address with no page. A Server Component with links only: Next.js sends this file with
 * every page of the app, so it must not pull in client code.
 */
export default function NotFound() {
  return (
    <main className="app not-found">
      <nav className="app-nav">
        <Link href="/" className="brand">
          <span className="mark" aria-hidden>♞</span>
          Chess Snap
        </Link>
      </nav>
      <section className="card-panel not-found-card">
        <span className="lost-king" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sets/cburnett/wK.svg" alt="" />
        </span>
        <h1>Page not found</h1>
        <p>There is no page at this address. Check the link, or go back to the board.</p>
        <div className="not-found-actions">
          <Link href="/play" className="pill dark-solid">Open the board</Link>
          <Link href="/puzzles" className="pill light">Solve a puzzle</Link>
        </div>
      </section>
    </main>
  );
}

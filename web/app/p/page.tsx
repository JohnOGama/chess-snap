import type { Metadata } from 'next';
import Link from 'next/link';
import AppShell from '../../components/AppShell';
import FooterLinks from '../../components/FooterLinks';
import Game from '../../components/Game';
import { sharedFen } from '../../lib/progress';

export const metadata: Metadata = { title: 'Shared position · Chess Snap' };

/** A position someone shared. The position is in the link; anyone can play it without signing in. */
export default async function SharedPage({ searchParams }: { searchParams: Promise<{ fen?: string | string[] }> }) {
  const fen = sharedFen((await searchParams).fen);
  return (
    <AppShell>
      {fen ? (
        <Game fen={fen} />
      ) : (
        <section className="card-panel shared-missing">
          <h2>This link has no position in it</h2>
          <p>The link may have been cut short when it was copied. Ask for it again, or set up a board yourself.</p>
          <Link href="/play" className="pill dark-solid">Open the board</Link>
        </section>
      )}
      <footer className="app-foot">
        Computer moves by Stockfish (GPLv3). <FooterLinks />
      </footer>
    </AppShell>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import AppShell from '../../components/AppShell';
import Game from '../../components/Game';
import { sharedFen } from '../../lib/progress';

export const metadata: Metadata = { title: 'A chess puzzle for you · Chess Snap', description: 'Someone shared a chess puzzle with you. Find the best move.' };

/** A position someone shared. The position is in the link; anyone can play it without signing in. */
export default async function SharedPage({ searchParams }: { searchParams: Promise<{ fen?: string | string[]; again?: string }> }) {
  const params = await searchParams;
  const fen = sharedFen(params.fen);
  return (
    <AppShell>
      {fen ? (
        // again: your own challenge reopened from /profile, not someone else's link.
        <Game fen={fen} shared={!params.again} />
      ) : (
        <section className="card-panel shared-missing">
          <h2>This link has no position in it</h2>
          <p>The link may have been cut short when it was copied. Ask for it again, or set up a board yourself.</p>
          <Link href="/" className="pill dark-solid">Open the board</Link>
        </section>
      )}
    </AppShell>
  );
}

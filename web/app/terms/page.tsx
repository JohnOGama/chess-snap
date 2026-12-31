import type { Metadata } from 'next';
import PageNav from '../../components/PageNav';
import { SITE } from '../../lib/site';

export const metadata: Metadata = { title: 'Terms · Chess Snap' };

export default function Terms() {
  return (
    <main className="app legal">
      <PageNav />
      <h2 className="page-title">Terms of use</h2>
      <p className="muted">Last updated {SITE.updated}</p>

      <h3>The service</h3>
      <p>
        {SITE.name} reads a picture of a chess board, shows the best line, lets you fix the position and play it against a chess engine, and has chess puzzles to solve. It is
        run by {SITE.operator}. By using it you agree to these terms.
      </p>

      <h3>Free to use</h3>
      <p>
        {SITE.name} is free, with or without an account. Daily caps on screenshots and puzzles, which reset at midnight UTC,
        stop scripts and abuse; nobody playing normally reaches them. We may change the caps or the features.
      </p>

      <h3>Support</h3>
      <p>
        You can choose to tip us through the support link when there is one. A tip is a gift: it buys no features, and it is
        handled by the service that hosts the link, under its own terms.
      </p>

      <h3>Your account</h3>
      <p>
        You only need an account to keep your progress on every device. You sign in with Google or an email link. Keep access to your email account safe; anyone who can read it can sign
        in as you. You can see and sign out your devices from the account page. Ask us at {SITE.contact} to delete your
        account.
      </p>

      <h3>Fair use</h3>
      <p>
        Don't try to get around the limits (for example with scripts or many accounts), overload the service, or use it to
        break the law. We may suspend accounts that do.
      </p>

      <h3>Your pictures</h3>
      <p>
        You must have the right to use the pictures you upload. We read them to find the position and do not keep them; see
        the <a href="/privacy">privacy policy</a>.
      </p>

      <h3>No guarantees</h3>
      <p>
        Board reading can be wrong, and the engine's moves are suggestions. The service is provided as it is, without
        warranties. To the extent the law allows, our liability is limited to the amount you paid us in the last 12 months.
      </p>

      <h3>Open source</h3>
      <p>
        {SITE.name} uses open-source software, including the Stockfish engine under the GPLv3. See{' '}
        <a href="/licenses">licences</a>.
      </p>

      <h3>Changes and contact</h3>
      <p>
        We may update these terms and will change the date above when we do. Questions, or a feature you would like to see:{' '}
        <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
      </p>
    </main>
  );
}

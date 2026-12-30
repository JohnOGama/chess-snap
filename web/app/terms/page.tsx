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
        {SITE.name} reads a picture of a chess board, lets you fix the position and play it against a chess engine. It is
        run by {SITE.operator}. By using it you agree to these terms.
      </p>

      <h3>Free and Pro</h3>
      <p>
        Anyone can use {SITE.name} for free, with a daily limit on screenshot reads that resets at midnight UTC. Pro removes
        that limit for as long as your subscription is active. Editing positions and playing the computer are always free.
        We may change limits or features; if a change makes Pro worse for you, you can cancel and ask for a refund of the
        unused part.
      </p>

      <h3>Payments</h3>
      <p>
        Pro is sold by our reseller and Merchant of Record, Polar Software Inc. (polar.sh), which handles payment, tax and
        invoices. Subscriptions renew automatically at the end of each period until you cancel. You can cancel at any time
        from your account page; you keep Pro until the end of the period you paid for. Refunds follow our{' '}
        <a href="/refunds">refund policy</a>.
      </p>

      <h3>Your account</h3>
      <p>
        You sign in with Google or an email link. Keep access to your email account safe; anyone who can read it can sign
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
        We may update these terms and will change the date above when we do. Questions: {SITE.contact}.
      </p>
    </main>
  );
}

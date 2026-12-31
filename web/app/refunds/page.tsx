import type { Metadata } from 'next';
import PageNav from '../../components/PageNav';
import { SITE, UNLOCK } from '../../lib/site';

export const metadata: Metadata = { title: 'Refunds · Chess Snap' };

export default function Refunds() {
  return (
    <main className="app legal">
      <PageNav />
      <h2 className="page-title">Refund policy</h2>
      <p className="muted">Last updated {SITE.updated}</p>

      <h3>14 days, no questions</h3>
      <p>
        If the unlock isn't for you, ask within 14 days of paying and we refund the {UNLOCK.price} in full. Write to{' '}
        {SITE.contact} with the email you signed in with.
      </p>

      <h3>One payment, no renewals</h3>
      <p>The unlock is a single payment. It is not a subscription, so nothing is charged again.</p>

      <h3>How refunds are paid</h3>
      <p>
        Refunds go back to the card or method you paid with, through Polar, our Merchant of Record. They usually show up
        within 5 to 10 business days. The unlock ends when the refund is made, and your account goes back to the free daily
        screenshots.
      </p>
    </main>
  );
}

import type { Metadata } from 'next';
import PageNav from '../../components/PageNav';
import { SITE } from '../../lib/site';

export const metadata: Metadata = { title: 'Refunds · Chess Snap' };

export default function Refunds() {
  return (
    <main className="app legal">
      <PageNav />
      <h2 className="page-title">Refund policy</h2>
      <p className="muted">Last updated {SITE.updated}</p>

      <h3>14 days, no questions</h3>
      <p>
        If Pro isn't for you, ask within 14 days of your first payment and we refund it in full. Write to {SITE.contact} with
        the email you signed in with.
      </p>

      <h3>Renewals</h3>
      <p>
        You can cancel any time from your account page, and you keep Pro until the end of the period you paid for. If a
        renewal went through by mistake, ask within 7 days of it and we refund it.
      </p>

      <h3>How refunds are paid</h3>
      <p>
        Refunds go back to the card or method you paid with, through Polar, our Merchant of Record. They usually show up
        within 5 to 10 business days. Pro ends when the refund is made.
      </p>
    </main>
  );
}

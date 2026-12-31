import type { Metadata } from 'next';
import PageNav from '../../components/PageNav';
import { SITE } from '../../lib/site';

export const metadata: Metadata = { title: 'Privacy · Chess Snap' };

export default function Privacy() {
  return (
    <main className="app legal">
      <PageNav />
      <h2 className="page-title">Privacy</h2>
      <p className="muted">Last updated {SITE.updated}</p>

      <h3>The short version</h3>
      <p>
        We keep what we need to run your account and the daily limit, nothing more. No ads, no tracking scripts, no selling
        data.
      </p>

      <h3>What we store</h3>
      <ul>
        <li>
          <b>Account:</b> your email, name, and (with Google sign-in) your Google profile picture link and account id.
        </li>
        <li>
          <b>Sign-ins:</b> for each signed-in device, the browser name and IP address, so you can see and sign out your
          devices.
        </li>
        <li>
          <b>Daily count:</b> how many screenshots were read and puzzles started today, per account or per anonymous
          visitor.
        </li>
        <li>
          <b>Streak and stats:</b> your current and best day streak and the last day you played, how many games you finished and won by checkmate,
          how many puzzles you tried and solved, and the ids of the puzzles you finished.
        </li>
        <li>
          <b>Friends and online games:</b> who your friends are, and the starting position and moves of online games
          you play, so both players see the same game. Friends and opponents see your name, or the part of your email
          before the @ if you have not set one, and your streak and stats.
        </li>
        <li>
          <b>Game history (signed in):</b> each game and puzzle you finish: the starting position, the moves, your side,
          the result and who you played, so your History page works on all your devices. Signed out, your history stays
          in your browser only.
        </li>
        <li>
          <b>Pro status:</b> whether you have Pro and when it ends.
        </li>
      </ul>

      <h3>What we don't store</h3>
      <ul>
        <li>Your screenshots. They are read in memory to find the position and then discarded.</li>
        <li>Positions you edit, and games you play while signed out. They stay in your browser; only the result (win, loss or draw) is sent. A shared link carries its position inside the link itself, so we never see it.</li>
        <li>Card or bank details. Payments are handled entirely by Polar.</li>
      </ul>

      <h3>Cookies</h3>
      <p>
        One cookie keeps you signed in. Visitors who are not signed in get one cookie with a random id so the daily limit
        works without an account. Your sound setting is kept in your browser's local storage. That's all.
      </p>

      <h3>Services we use</h3>
      <ul>
        <li>Neon (database hosting, United States)</li>
        <li>Polar (payments, tax and invoices, as Merchant of Record)</li>
        <li>Resend (sending sign-in emails)</li>
        <li>Google (only if you choose "Continue with Google")</li>
      </ul>

      <h3>Your choices</h3>
      <p>
        You can sign out any device from the account page. To get a copy of your data or delete your account, write to{' '}
        {SITE.contact}; we answer within 30 days. Polar keeps payment records as tax law requires.
      </p>

      <h3>Contact</h3>
      <p>
        {SITE.operator}, {SITE.contact}.
      </p>
    </main>
  );
}

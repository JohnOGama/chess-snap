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
        We keep what we need to run your account and the daily caps, nothing more. No ads, no tracking scripts, no selling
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
          visitor, for the anti-abuse caps.
        </li>
        <li>
          <b>Streak and stats:</b> your current and best day streak and the last day you played, how many challenges you started (each new position or restart) and how many games you finished and won by checkmate,
          how many puzzles you tried and solved, and the ids of the puzzles you finished. Signed out, these belong to the anonymous
          visitor id and move to your account when you sign in.
        </li>
        <li>
          <b>Game history (signed in):</b> each game and puzzle you finish: the starting position, the moves, your side,
          the result and who you played, so your games are kept on all your devices. Signed out, your history stays
          in your browser only.
        </li>
      </ul>

      <h3>What we don't store</h3>
      <ul>
        <li>Your screenshots. They are read in memory to find the position and then discarded.</li>
        <li>Positions you edit, and games you play while signed out. They stay in your browser; only the result (win, loss or draw) is sent. A shared link carries its position inside the link itself, so we never see it.</li>
        <li>Card or bank details. Chess Snap is free and takes no payments; a tip through the support link is handled by that service.</li>
      </ul>

      <h3>Cookies</h3>
      <p>
        One cookie keeps you signed in. Visitors who are not signed in get one cookie with a random id so the daily limit
        works without an account. Your settings (sound, dark mode, board settings) and, while signed out, your finished games are kept in your browser's local storage. That's all.
      </p>

      <h3>Services we use</h3>
      <ul>
        <li>Neon (database hosting, United States)</li>
        <li>Resend (sending sign-in emails)</li>
        <li>Google (only if you choose "Continue with Google")</li>
      </ul>

      <h3>Your choices</h3>
      <p>
        You can sign out any device from the account page. To get a copy of your data or delete your account, write to{' '}
        {SITE.contact}; we answer within 30 days.
      </p>

      <h3>Contact</h3>
      <p>
        {SITE.operator}, <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
      </p>
    </main>
  );
}

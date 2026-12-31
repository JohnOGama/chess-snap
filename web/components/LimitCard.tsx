import Link from 'next/link';
import { UNLOCK } from '../lib/site';
import type { Plan } from '../lib/useMe';

/** Shown instead of an error when the daily cap is reached (API answered 402). `plan` comes from the 402 body. */
export default function LimitCard({
  limit,
  resetsAt,
  what = 'screenshots',
  plan,
}: {
  limit: number;
  resetsAt: string;
  what?: 'screenshots' | 'puzzles';
  plan?: Plan;
}) {
  const hours = Math.max(1, Math.ceil((new Date(resetsAt).getTime() - Date.now()) / 3_600_000));
  const back = what === 'puzzles' ? '/puzzles' : '/';

  if (plan === 'anon') {
    return (
      <section className="limit-card" role="alert">
        <p>You've used today's {limit} free {what}. More in {hours} h.</p>
        <p className="muted small">
          Sign in for a free {UNLOCK.trialDays}-day trial: screenshots and puzzles without the daily limits, and your
          profile. It also saves your progress.
        </p>
        <Link href={`/signin?next=${back}`} className="pill dark-solid">Start free trial</Link>
      </section>
    );
  }
  if (plan === 'free') {
    return (
      <section className="limit-card" role="alert">
        <p>Your free trial has ended, so it's {limit} {what} a day. More in {hours} h.</p>
        <p className="muted small">
          Unlock Chess Snap once for {UNLOCK.price}: screenshots and puzzles without the daily limits, and your profile,
          for good.
        </p>
        <Link href="/pricing" className="pill dark-solid">Unlock for {UNLOCK.price}</Link>
      </section>
    );
  }
  return (
    <section className="limit-card" role="alert">
      <p>
        You've reached today's limit of {limit} {what}. It resets in {hours} h.
      </p>
      <p className="muted small">
        {what === 'puzzles' ? 'You can still play any position against the computer.' : 'You can still set up a board by hand and play it.'}
      </p>
    </section>
  );
}

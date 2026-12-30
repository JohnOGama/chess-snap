import Link from 'next/link';

/** Shown instead of an error when the free daily limit is used up (API answered 402). */
export default function LimitCard({
  limit,
  resetsAt,
  signedIn,
  what = 'screenshots',
}: {
  limit: number;
  resetsAt: string;
  signedIn: boolean;
  what?: 'screenshots' | 'puzzles';
}) {
  const hours = Math.max(1, Math.ceil((new Date(resetsAt).getTime() - Date.now()) / 3_600_000));
  return (
    <section className="limit-card" role="alert">
      <p>
        You've used your {limit} free {what} today. They reset in {hours} h. Go Pro for unlimited.
      </p>
      <p className="muted small">
        {what === 'puzzles' ? 'You can still play any position against the computer.' : 'You can still set up a board by hand and play it.'}
      </p>
      <span className="row">
        <Link href="/pricing" className="pill dark-solid">Go Pro</Link>
        {!signedIn && <Link href={`/signin?next=${what === 'puzzles' ? '/puzzles' : '/play'}`} className="pill light">Sign in</Link>}
      </span>
    </section>
  );
}

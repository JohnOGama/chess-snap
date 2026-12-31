/** Shown instead of an error when the daily cap is reached (API answered 402). The caps only stop abuse. */
export default function LimitCard({
  limit,
  resetsAt,
  what = 'screenshots',
}: {
  limit: number;
  resetsAt: string;
  what?: 'screenshots' | 'puzzles';
}) {
  const hours = Math.max(1, Math.ceil((new Date(resetsAt).getTime() - Date.now()) / 3_600_000));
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

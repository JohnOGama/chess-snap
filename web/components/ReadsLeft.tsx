import Link from 'next/link';
import type { Me } from '../lib/useMe';

/** Today's free screenshots: one pip each, greyed as they are used, and when they come back. */
export default function ReadsLeft({ me }: { me: Me }) {
  if (me.pro) {
    return (
      <p className="reads">
        <span className="pro-chip">Pro</span> Unlimited screenshots
      </p>
    );
  }
  const limit = me.limits.screenshot;
  const left = limit - Math.min(limit, me.usage.screenshot);
  const back = new Date(me.resetsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <div className="reads" title={`Each screenshot you turn into a board uses one. Back to ${limit} at ${back}.`}>
      <span className="pips" aria-hidden>
        {Array.from({ length: limit }, (_, i) => (
          <i key={i} className={i < limit - left ? 'used' : undefined} />
        ))}
      </span>
      <span>
        {left
          ? `${left} of ${limit} free screenshots left today.`
          : `No free screenshots left. Back to ${limit} at ${back}.`}{' '}
        <Link href="/pricing">Unlimited with Pro</Link>
      </span>
    </div>
  );
}

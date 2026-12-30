import Link from 'next/link';
import type { Me } from '../lib/useMe';

/** Today's screenshot reads: one pip per free read, filled as they are used. */
export default function ReadsLeft({ me }: { me: Me }) {
  if (me.pro) {
    return (
      <p className="reads">
        <span className="pro-chip">Pro</span> Unlimited reads
      </p>
    );
  }
  const limit = me.limits.screenshot;
  const used = Math.min(limit, me.usage.screenshot);
  return (
    <div className="reads">
      <span className="pips" aria-hidden>
        {Array.from({ length: limit }, (_, i) => (
          <i key={i} className={i < used ? 'used' : undefined} />
        ))}
      </span>
      <span>
        {limit - used} of {limit} free reads left today. <Link href="/pricing">Unlimited with Pro</Link>
      </span>
    </div>
  );
}

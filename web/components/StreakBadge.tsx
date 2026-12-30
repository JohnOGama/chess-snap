import type { Tier } from '../lib/progress';

/** An animated medal for a streak milestone. Each tier has its own colours and motion (see .badge in globals.css). */
export default function StreakBadge({ tier, size = 160 }: { tier: Tier; size?: number }) {
  return (
    <span className={`badge badge-${tier.at}`} style={{ '--size': `${size}px` } as React.CSSProperties} aria-label={`${tier.name}: ${tier.at} days in a row`}>
      <span className="badge-rays" />
      <span className="badge-ring" />
      <span className="badge-core">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/sets/cburnett/${tier.piece}.svg`} alt="" />
      </span>
      <span className="badge-sparks"><i /><i /><i /></span>
      <span className="badge-num">{tier.at}</span>
    </span>
  );
}

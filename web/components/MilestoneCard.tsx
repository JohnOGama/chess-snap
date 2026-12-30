'use client';

import { TIERS } from '../lib/progress';
import Confetti from './Confetti';
import StreakBadge from './StreakBadge';

/** Shown over the board when the day streak reaches 10, 20, 40… days. */
export default function MilestoneCard({ at, onClose }: { at: number; onClose: () => void }) {
  const tier = TIERS.find((t) => t.at === at);
  if (!tier) return null;
  return (
    <>
      <div className="solved-dim" />
      <Confetti />
      <div className="solved-card milestone-card" role="status">
        <StreakBadge tier={tier} />
        <b>{at} days in a row</b>
        <p>You earned the {tier.name}.</p>
        <button className="primary" onClick={onClose}>Keep going</button>
      </div>
    </>
  );
}

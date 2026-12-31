import { LEVELS } from './puzzleLevels';

/** The puzzle level a rating sits in ("Knight level"), for the profile and the card. */
export function ratingLevel(rating: number) {
  return [...LEVELS].reverse().find((l) => rating >= l.min) ?? LEVELS[0];
}

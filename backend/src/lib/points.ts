// Both rules are mirrored in frontend/src/lib/format.ts: change them together.

/** Percent of a challenge's points an admin can give on approval. */
export const SHARES = [100, 75, 50];

/** Extra points for an urgent challenge. The share never reduces it: 75% of 500 on an urgent one is 375 + 100. */
export const URGENT_BONUS = 100;
export const bonusFor = (priority: string) => (priority === 'urgent' ? URGENT_BONUS : 0);

/** What an approved submission earns, before it is split across a team. */
export const awardFor = (points: number, percent: number, priority: string) =>
  Math.round(points * percent / 100) + bonusFor(priority);

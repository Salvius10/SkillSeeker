const DAY = 86_400_000;

export const initials = (name?: string | null) =>
  (name ?? '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(diff / DAY);
  if (d === 1) return 'Yesterday';
  return d < 7 ? `${d} days ago` : shortDate(iso);
}

// The API accepts work until the end of the due date, so count to midnight.
function endOf(iso: string) {
  const end = new Date(iso);
  return end.setHours(23, 59, 59, 999);
}

export const daysLeft = (iso: string) => Math.floor((endOf(iso) - Date.now()) / DAY);

export function dueText(iso: string | null) {
  if (!iso) return 'No due date';
  const days = daysLeft(iso);
  if (days < 0) return `Was due ${shortDate(iso)}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return days <= 7 ? `Due ${shortDate(iso)}, ${days} days left` : `Due ${shortDate(iso)}`;
}

export function ordinal(n: number) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

/** The points an admin can give a challenge. One saved before this list (say 150) keeps its value as a choice. */
export const POINT_CHOICES = [100, 200, 300, 400, 500];
export const pointChoices = (current: string | number) => {
  const n = Number(current);
  return n > 0 && !POINT_CHOICES.includes(n) ? [...POINT_CHOICES, n].sort((a, b) => a - b) : POINT_CHOICES;
};

/** Percent of a challenge's points an admin can give on approval. Mirrors backend/src/lib/points.ts. */
export const SHARES = [100, 75, 50];
export const pointsFor = (base: number, share: number) => Math.round((base * share) / 100);

/** Extra points for an urgent challenge, on top of whatever share is given. Mirrors backend/src/lib/points.ts. */
export const URGENT_BONUS = 100;
export const bonusFor = (priority?: string) => (priority === 'urgent' ? URGENT_BONUS : 0);

// points_awarded is the whole team's award. The API splits it evenly and gives the submitter the remainder.
export function myShare(s?: { points_awarded?: number | null; team_member_ids?: string[] | null }) {
  if (s?.points_awarded == null) return null;
  const size = s.team_member_ids?.length || 1;
  return Math.floor(s.points_awarded / size) + (s.points_awarded % size);
}

/** The longest description the server accepts (backend/src/routes/challenges.ts). */
export const MAX_DESCRIPTION = 5000;

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export const apiError = (e: unknown, fallback: string) =>
  (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

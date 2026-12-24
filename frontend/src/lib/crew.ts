import type { Challenge, Submission } from '../types';

/** One person or team. `extra` counts teammates whose names the API doesn't send. */
export interface Entry {
  id: string;
  people: { id: string; name: string }[];
  extra: number;
}

export interface Crew {
  working: Entry[];
  review: Entry[];
  finished: Entry[]; // in order of approval
}

const toEntry = (s: Submission): Entry => ({
  id: s.id,
  people: [{ id: s.user_id, name: s.user?.name ?? 'Unknown' }],
  extra: Math.max(0, (s.team_member_ids?.length ?? 1) - 1),
});

/** Everyone who took a challenge on, whatever stage they are at. */
export const pickedBy = (crew: Crew) => [...crew.working, ...crew.review, ...crew.finished];

/** How many people or teams have taken a challenge on, finished or not. A team counts once. */
export const crewSize = (crew: Crew) => pickedBy(crew).length;

/** Who is at which stage of a challenge. Someone asked for a revision is back to working on it. */
export function crewOf(c: Challenge, submissions: Submission[]): Crew {
  const own = submissions.filter(s => s.challenge_id === c.id);
  const pending = own.filter(s => s.status === 'pending');
  const waiting = new Set(pending.flatMap(s => [s.user_id, ...(s.team_member_ids ?? [])]));

  const teams = new Map<string, Entry>();
  for (const p of c.pickers ?? []) {
    if (waiting.has(p.id)) continue;
    const key = p.team_id ?? p.id;
    const team = teams.get(key) ?? { id: key, people: [], extra: 0 };
    if (p.is_lead) team.people.unshift(p); else team.people.push(p);
    teams.set(key, team);
  }

  return {
    working: [...teams.values()],
    review: pending.map(toEntry),
    finished: own.filter(s => s.status === 'approved')
      .sort((a, b) => (a.reviewed_at ?? '').localeCompare(b.reviewed_at ?? ''))
      .map(toEntry),
  };
}

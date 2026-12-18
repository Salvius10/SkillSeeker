import { Router, Request, Response } from 'express';
import { supabase } from '../db';
import { requireAuth } from '../middleware/auth';
import { readAll } from '../lib/readAll';

const router = Router();

interface Approved {
  id: string;
  user_id: string;
  points_awarded: number | null;
  team_member_ids: string[] | null;
  challenge: { points: number } | { points: number }[] | null;
}

/**
 * Each person's part of one approved submission, split the way approval split it
 * (PUT /submissions/:id/review): evenly across the team, any remainder to the submitter.
 */
function shares(s: Approved) {
  const members = s.team_member_ids?.length ? s.team_member_ids : [s.user_id];
  const challenge = Array.isArray(s.challenge) ? s.challenge[0] : s.challenge;
  const total = s.points_awarded ?? challenge?.points ?? 0; // approvals from before points_awarded existed
  const share = Math.floor(total / members.length);
  return members.map(id => ({ id, points: share + (id === s.user_id ? total - share * members.length : 0) }));
}

// Everyone with points this period, highest first. People level on points share a place: 1, 2, 2, 4.
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const month = req.query.period === 'month';
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  try {
    const [people, approved] = await Promise.all([
      readAll<{ id: string; name: string; team: string; points: number }>((from, to) =>
        supabase.from('users').select('id, name, team, points').eq('role', 'employee').order('id').range(from, to)),
      readAll<Approved>((from, to) => {
        let q = supabase
          .from('submissions')
          .select('id, user_id, points_awarded, team_member_ids, challenge:challenges!challenge_id(points)')
          .eq('status', 'approved');
        if (month) q = q.gte('reviewed_at', monthStart);
        return q.order('id').range(from, to);
      }),
    ]);

    const earned = new Map<string, number>();
    const completed = new Map<string, number>();
    for (const s of approved) {
      for (const { id, points } of shares(s)) {
        earned.set(id, (earned.get(id) ?? 0) + points);
        completed.set(id, (completed.get(id) ?? 0) + 1);
      }
    }

    // All time uses the running total that the profile and top bar show; a month adds up that month's awards
    const rows = people
      .map(u => ({ user_id: u.id, name: u.name, team: u.team, points: month ? earned.get(u.id) ?? 0 : u.points, challenge_count: completed.get(u.id) ?? 0 }))
      .filter(r => r.points > 0)
      .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

    let place = 0;
    res.json(rows.map((r, i) => {
      if (i === 0 || r.points !== rows[i - 1].points) place = i + 1;
      return { rank: place, ...r };
    }));
  } catch (err) {
    console.error('[leaderboard.GET]', err);
    res.status(500).json({ error: 'Could not load leaderboard' });
  }
});

export default router;

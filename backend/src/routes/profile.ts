import { Router, Request, Response } from 'express';
import { supabase } from '../db';
import { requireAuth } from '../middleware/auth';
import { readAll } from '../lib/readAll';

const router = Router();

router.get('/', requireAuth, async (req: Request, res: Response) => {
  try {
  const userId = req.user!.id;

  const [
    { data: user },
    { data: submissions },
    { data: badges },
    rankData,
  ] = await Promise.all([
    supabase.from('users').select('id, name, email, team, role, points, created_at').eq('id', userId).single(),
    supabase.from('submissions').select('*, challenge:challenges(title, points, category)').eq('user_id', userId).order('created_at', { ascending: false }).limit(20),
    supabase.from('badges').select('*').eq('user_id', userId),
    readAll<{ id: string; points: number; team: string }>((from, to) =>
      supabase.from('users').select('id, points, team').eq('role', 'employee').order('id').range(from, to)),
  ]);

  // Same places as the leaderboard: people level on points share one.
  // 0 means no place: admins, and anyone not on the board yet because they have no points.
  const myPoints = user?.points ?? 0;
  const ranked = myPoints > 0 && rankData.some(u => u.id === userId);
  const placeAmong = (list: { points: number }[]) => ranked ? 1 + list.filter(u => u.points > myPoints).length : 0;
  const rank = placeAmong(rankData);
  const totalEmployees = rankData.length;

  // Rank within the user's team
  const userTeam = user?.team ?? '';
  const teamMembers = rankData.filter(u => u.team === userTeam);
  const teamRank = placeAmong(teamMembers);
  const teamSize = teamMembers.length;

  // Submission breakdown
  const allSubs = submissions ?? [];
  const submissionStats = {
    total: allSubs.length,
    approved: allSubs.filter(s => s.status === 'approved').length,
    rejected: allSubs.filter(s => s.status === 'rejected').length,
    pending: allSubs.filter(s => s.status === 'pending').length,
  };

  // Points earned per category (approved only)
  const catPts: Record<string, number> = {};
  for (const s of allSubs) {
    if (s.status === 'approved' && s.challenge?.category) {
      const cat = s.challenge.category;
      catPts[cat] = (catPts[cat] ?? 0) + (s.points_awarded ?? s.challenge.points ?? 0);
    }
  }
  const points_by_category = Object.entries(catPts)
    .sort((a, b) => b[1] - a[1])
    .map(([category, points]) => ({ category, points }));

  res.json({
    user,
    submissions: allSubs,
    badges: badges || [],
    rank,
    total_employees: totalEmployees,
    team_rank: teamRank,
    team_size: teamSize,
    submission_stats: submissionStats,
    points_by_category,
  });
  } catch (err) {
    console.error('[profile.GET]', err);
    res.status(500).json({ error: 'Failed to load profile. Please try again.' });
  }
});

export default router;

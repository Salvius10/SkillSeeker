import { Router, Request, Response } from 'express';
import { supabase } from '../db';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { notifyAllEmployees, notifyUsers } from '../lib/notify';
import { bonusFor } from '../lib/points';
import { removeSampleFiles } from './samples';

const router = Router();

const MIN_POINTS = 1;
const MAX_POINTS = 10000;
const MAX_TITLE = 200;
const MAX_DESCRIPTION = 5000;
const MAX_CATEGORY = 80;
const MAX_SAMPLE_TEXT = 20000;
const SUBMISSION_TYPES = new Set(['text', 'github_url', 'presentation_url', 'folder_url']);

function validatePoints(points: unknown): { ok: true; value: number } | { ok: false; error: string } {
  const n = Number(points);
  if (!Number.isInteger(n)) return { ok: false, error: 'points must be an integer' };
  if (n < MIN_POINTS) return { ok: false, error: `points must be at least ${MIN_POINTS}` };
  if (n > MAX_POINTS) return { ok: false, error: `points cannot exceed ${MAX_POINTS}` };
  return { ok: true, value: n };
}

const isBlank = (v: unknown) => v === undefined || v === null || String(v).trim() === '';

// Limits that apply to drafts and published challenges alike. Only checks the fields that were sent.
function fieldError(body: Record<string, unknown>): string | null {
  const { title, description, sample_text, allowed_submission_types: types } = body;
  if (typeof title === 'string' && title.trim().length > MAX_TITLE) return `Title must be ${MAX_TITLE} characters or fewer`;
  if (typeof description === 'string' && description.trim().length > MAX_DESCRIPTION) return `Description must be ${MAX_DESCRIPTION} characters or fewer`;
  if (sample_text !== undefined && sample_text !== null && typeof sample_text !== 'string') return 'Invalid sample text';
  if (typeof sample_text === 'string' && sample_text.length > MAX_SAMPLE_TEXT) return `Sample text must be ${MAX_SAMPLE_TEXT.toLocaleString('en-US')} characters or fewer`;
  if (types !== undefined && types !== null && (!Array.isArray(types) || !types.every(t => SUBMISSION_TYPES.has(t)))) return 'Invalid submission format';
  return null;
}

// What a challenge needs before employees can see it. Drafts skip this.
function publishError(c: Record<string, unknown>): string | null {
  if ([c.title, c.description, c.acceptance_criteria, c.output_format].some(isBlank) || !c.points) {
    return 'title, description, acceptance criteria, output format and points are required';
  }
  if (!Array.isArray(c.allowed_submission_types) || !c.allowed_submission_types.length) return 'Select at least one allowed submission format';
  return null;
}

// Runs once per challenge, when it first becomes visible to employees.
async function announceChallenge(challenge: { id: string; title: string; description: string; points: number; priority: string }, adminId: string) {
  await supabase.from('news_posts').insert({
    title: `New Challenge: ${challenge.title}`,
    content: challenge.description,
    points_awarded: 0,
    user_id: adminId,
    challenge_id: challenge.id,
  });
  const bonus = bonusFor(challenge.priority);
  await notifyAllEmployees('new_challenge', `New challenge available: ${challenge.title} · ${challenge.points} pts${bonus ? ` +${bonus} urgent bonus` : ''}`);
}

router.get('/', requireAuth, async (req: Request, res: Response) => {
  const { filter, minPoints, category, includeDrafts } = req.query;

  let query = supabase
    .from('challenges')
    .select(`*, entry_count:submissions!challenge_id(count), creator:users!created_by(name)`)
    .order('created_at', { ascending: false });

  // Drafts stay hidden unless an admin explicitly asks for them
  if (!(includeDrafts === 'true' && req.user!.role === 'admin')) query = query.neq('status', 'draft');

  const minPtsNum = Number(minPoints);
  if (minPoints && Number.isFinite(minPtsNum)) query = query.gte('points', minPtsNum);
  if (category) query = query.eq('category', String(category).slice(0, MAX_CATEGORY));
  if (filter === 'urgent') query = query.eq('priority', 'urgent').eq('status', 'open');
  else if (filter === 'open') query = query.eq('status', 'open');
  else if (filter === 'closed') query = query.eq('status', 'closed');

  const { data, error } = await query;
  if (error) { console.error('[challenges.GET]', error); res.status(500).json({ error: 'Could not load challenges' }); return; }

  const flatten = (rows: typeof data) =>
    (rows || []).map(c => ({
      ...c,
      entry_count: Array.isArray(c.entry_count) ? (c.entry_count[0]?.count ?? 0) : (c.entry_count ?? 0),
    }));

  const [{ data: pickRows }, { data: approvedRows }] = await Promise.all([
    supabase.from('picks').select('challenge_id, team_id, user:users!user_id(id, name)'),
    supabase.from('submissions').select('challenge_id').eq('status', 'approved'),
  ]);

  // So the admin (and teammates) can see who's grouped into which team, not just a flat picker list.
  const pickTeamIds = [...new Set((pickRows ?? []).map(p => p.team_id).filter((id): id is string => !!id))];
  let leadByTeam: Record<string, string> = {};
  if (pickTeamIds.length) {
    const { data: teamsData } = await supabase.from('challenge_teams').select('id, lead_id').in('id', pickTeamIds);
    leadByTeam = Object.fromEntries((teamsData ?? []).map(t => [t.id, t.lead_id]));
  }

  const pickersMap: Record<string, { id: string; name: string; team_id: string | null; is_lead: boolean }[]> = {};
  for (const p of (pickRows || [])) {
    const raw = p.user as unknown;
    const u = (Array.isArray(raw) ? raw[0] : raw) as { id: string; name: string } | null;
    if (!u) continue;
    if (!pickersMap[p.challenge_id]) pickersMap[p.challenge_id] = [];
    pickersMap[p.challenge_id].push({
      id: u.id,
      name: u.name,
      team_id: p.team_id ?? null,
      is_lead: !!p.team_id && leadByTeam[p.team_id] === u.id,
    });
  }

  const approvedCountMap: Record<string, number> = {};
  for (const s of (approvedRows || [])) {
    approvedCountMap[s.challenge_id] = (approvedCountMap[s.challenge_id] || 0) + 1;
  }

  const withCounts = (rows: ReturnType<typeof flatten>) =>
    rows.map(c => ({
      ...c,
      pickers: pickersMap[c.id] || [],
      pick_count: (pickersMap[c.id] || []).length,
      approved_count: approvedCountMap[c.id] || 0,
    }));

  if (req.user!.role === 'employee') {
    const { data: mySubs } = await supabase
      .from('submissions')
      .select('id, challenge_id, status, submission_type, user_id')
      .eq('user_id', req.user!.id);

    // Teammates share one submission — surface it to everyone on the team, not just whoever hit Submit.
    const { data: myTeamPicks } = await supabase
      .from('picks')
      .select('challenge_id, team_id')
      .eq('user_id', req.user!.id)
      .not('team_id', 'is', null);

    let teamSubs: typeof mySubs = [];
    if (myTeamPicks?.length) {
      const teamIds = myTeamPicks.map(p => p.team_id);
      const { data: teammatePicks } = await supabase
        .from('picks')
        .select('challenge_id, user_id')
        .in('team_id', teamIds as string[]);

      const teammateIdsByChallenge: Record<string, string[]> = {};
      for (const p of teammatePicks ?? []) {
        (teammateIdsByChallenge[p.challenge_id] ??= []).push(p.user_id);
      }

      const { data: subsOnMyChallenges } = await supabase
        .from('submissions')
        .select('id, challenge_id, status, submission_type, user_id')
        .in('challenge_id', myTeamPicks.map(p => p.challenge_id));

      teamSubs = (subsOnMyChallenges ?? []).filter(s => (teammateIdsByChallenge[s.challenge_id] ?? []).includes(s.user_id));
    }

    const subMap = Object.fromEntries(
      [...teamSubs, ...(mySubs || [])].map(s => [s.challenge_id, { id: s.id, status: s.status, type: s.submission_type }])
    );
    const enriched = withCounts(flatten(data)).map(c => ({
      ...c,
      my_submission_status: subMap[c.id]?.status || null,
      my_submission_id: subMap[c.id]?.id || null,
      my_submission_type: subMap[c.id]?.type || null,
    }));
    res.json(enriched);
    return;
  }

  res.json(withCounts(flatten(data)));
});

router.post('/', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { title, description, acceptance_criteria, output_format, notes, sample_text, category, points, due_date, priority, status, allowed_submission_types } = req.body;
  const isDraft = status === 'draft';

  const invalid = fieldError(req.body) ?? (isDraft ? null : publishError(req.body));
  if (invalid) { res.status(400).json({ error: invalid }); return; }

  // A draft without points is stored as 0; publishing requires a real value
  let pointsValue = 0;
  if (!isDraft || !isBlank(points)) {
    const ptsResult = validatePoints(points);
    if (!ptsResult.ok) { res.status(400).json({ error: ptsResult.error }); return; }
    pointsValue = ptsResult.value;
  }

  const { data, error } = await supabase
    .from('challenges')
    .insert({
      title: title ?? '',
      description: description ?? '',
      acceptance_criteria: acceptance_criteria ?? '',
      output_format: output_format ?? '',
      notes: notes || '',
      sample_text: sample_text || '',
      category: category || undefined,
      points: pointsValue,
      due_date: due_date || null,
      priority: priority || 'normal',
      status: status || 'open',
      created_by: req.user!.id,
      allowed_submission_types: allowed_submission_types ?? [],
    })
    .select()
    .single();
  if (error) { console.error('[challenges.POST]', JSON.stringify(error)); res.status(500).json({ error: isDraft ? 'Could not save draft' : 'Could not create challenge', debug: error.message }); return; }

  if (!isDraft) await announceChallenge(data, req.user!.id);

  res.status(201).json(data);
});

// Single challenge, used to reopen a draft in the create form
router.get('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { data, error } = await supabase.from('challenges').select('*').eq('id', req.params.id).maybeSingle();
  if (error) { console.error('[challenges.GET one]', error); res.status(500).json({ error: 'Could not load challenge' }); return; }
  if (!data) { res.status(404).json({ error: 'Challenge not found' }); return; }
  res.json(data);
});

router.get('/:id/comments', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { data, error } = await supabase
    .from('challenge_comments')
    .select(`*, author:users!user_id(id, name, team, role), likes:challenge_comment_likes(user_id)`)
    .eq('challenge_id', req.params.id)
    .order('created_at', { ascending: true });
  if (error) { console.error('[challenges.GET comments]', error); res.status(500).json({ error: 'Could not load comments' }); return; }
  res.json((data || []).map(c => ({
    ...c,
    like_count: Array.isArray(c.likes) ? c.likes.length : 0,
    my_like: Array.isArray(c.likes) ? c.likes.some((l: { user_id: string }) => l.user_id === userId) : false,
    likes: undefined,
  })));
});

router.post('/:id/comments', requireAuth, async (req: Request, res: Response) => {
  const { message } = req.body;
  if (!message?.trim()) { res.status(400).json({ error: 'message is required' }); return; }
  if (message.trim().length > 2000) { res.status(400).json({ error: 'Message must be 2000 characters or fewer' }); return; }

  const { data, error } = await supabase
    .from('challenge_comments')
    .insert({ challenge_id: req.params.id, user_id: req.user!.id, message: message.trim() })
    .select(`*, author:users!user_id(id, name, team, role)`)
    .single();
  if (error) { console.error('[challenges.POST comment]', error); res.status(500).json({ error: 'Could not post comment' }); return; }
  res.status(201).json({ ...data, like_count: 0, my_like: false });
});

router.post('/:id/comments/:commentId/like', requireAuth, async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const { commentId } = req.params;

  const { data: existing } = await supabase
    .from('challenge_comment_likes')
    .select('id')
    .eq('comment_id', commentId)
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) {
    await supabase.from('challenge_comment_likes').delete().eq('id', existing.id);
    res.json({ liked: false });
  } else {
    await supabase.from('challenge_comment_likes').insert({ comment_id: commentId, user_id: userId });
    res.json({ liked: true });
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { title, description, acceptance_criteria, output_format, notes, sample_text, category, points, due_date, priority, status, allowed_submission_types } = req.body;

  const { data: existing, error: loadErr } = await supabase.from('challenges').select('*').eq('id', req.params.id).maybeSingle();
  if (loadErr) { console.error('[challenges.PUT load]', loadErr); res.status(500).json({ error: 'Could not update challenge' }); return; }
  if (!existing) { res.status(404).json({ error: 'Challenge not found' }); return; }

  const wasDraft = existing.status === 'draft';
  const staysDraft = wasDraft && (status === undefined || status === 'draft');
  const publishing = wasDraft && status === 'open';
  if (wasDraft && !staysDraft && !publishing) { res.status(400).json({ error: 'A draft has to be published before it can be closed' }); return; }
  if (!wasDraft && status === 'draft') { res.status(409).json({ error: 'This challenge is already published and cannot go back to being a draft' }); return; }

  const invalid = fieldError(req.body);
  if (invalid) { res.status(400).json({ error: invalid }); return; }
  if (!wasDraft && allowed_submission_types !== undefined && !allowed_submission_types?.length) {
    res.status(400).json({ error: 'Select at least one allowed submission format' }); return;
  }

  let validatedPoints: number | undefined;
  if (staysDraft && points !== undefined && isBlank(points)) {
    validatedPoints = 0;
  } else if (points !== undefined) {
    const ptsResult = validatePoints(points);
    if (!ptsResult.ok) { res.status(400).json({ error: ptsResult.error }); return; }
    validatedPoints = ptsResult.value;
  }

  const changes = {
    title, description, acceptance_criteria, output_format, notes, priority, status, allowed_submission_types,
    sample_text: sample_text === null ? '' : sample_text,
    category: category === undefined ? undefined : (category || 'General'),
    points: validatedPoints,
    due_date: due_date === undefined ? undefined : (due_date || null), // a cleared date input sends ''
  };

  if (publishing) {
    const sent = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    const incomplete = publishError({ ...existing, ...sent });
    if (incomplete) { res.status(400).json({ error: incomplete }); return; }
  }

  // Matching on the status we just read means two simultaneous publishes can't both announce the challenge.
  // created_at moves to publish time so the challenge lists as new, not as old as its first draft.
  const { data, error } = await supabase
    .from('challenges')
    .update(publishing ? { ...changes, created_at: new Date().toISOString() } : changes)
    .eq('id', req.params.id)
    .eq('status', existing.status)
    .select()
    .maybeSingle();
  if (error) { console.error('[challenges.PUT]', error); res.status(500).json({ error: 'Could not update challenge' }); return; }
  if (!data) { res.status(409).json({ error: 'Someone else just changed this challenge. Refresh and try again.' }); return; }

  if (publishing) await announceChallenge(data, req.user!.id);
  if (wasDraft) { res.json(data); return; }

  const { data: picks } = await supabase
    .from('picks')
    .select('user_id')
    .eq('challenge_id', req.params.id);

  if (picks?.length) {
    let notifMsg: string;
    let notifType: string;
    if (data.status === 'closed' && existing.status !== 'closed') {
      notifMsg = `⚠️ Challenge closed: "${data.title}" — it is no longer accepting submissions`;
      notifType = 'challenge_closed';
    } else {
      // The edit form sends every field, so compare with the old row to report only real changes
      const changed: string[] = [];
      if (data.status !== existing.status) changed.push('reopened for submissions');
      if (data.points !== existing.points) changed.push(`points changed from ${existing.points} to ${data.points}`);
      if (data.due_date !== existing.due_date) changed.push('due date updated');
      if (data.priority !== existing.priority) changed.push(`priority set to ${data.priority}`);
      if (data.title !== existing.title) changed.push('title updated');
      notifMsg = `Challenge updated: "${data.title}"${changed.length ? ' · ' + changed.join(', ') : ''}`;
      notifType = 'challenge_updated';
    }

    await notifyUsers(picks.map(p => p.user_id), notifType, notifMsg);
  }

  res.json(data);
});

router.delete('/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const id = req.params.id;
  const { data: row } = await supabase.from('challenges').select('sample_files').eq('id', id).maybeSingle();
  // Delete child records that don't have ON DELETE CASCADE
  await supabase.from('submission_messages').delete().in(
    'submission_id',
    (await supabase.from('submissions').select('id').eq('challenge_id', id)).data?.map(s => s.id) ?? []
  );
  await supabase.from('submissions').delete().eq('challenge_id', id);
  await supabase.from('news_posts').delete().eq('challenge_id', id);

  const { error } = await supabase.from('challenges').delete().eq('id', id);
  if (error) { console.error('[challenges.DELETE]', error); res.status(500).json({ error: 'Could not delete challenge' }); return; }
  await removeSampleFiles(((row?.sample_files ?? []) as { path: string }[]).map(f => f.path));
  res.status(204).end();
});

export default router;

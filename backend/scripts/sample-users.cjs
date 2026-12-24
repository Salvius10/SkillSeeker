// Adds the made-up employees in content/sample-users.json who aren't there yet, with their submissions.
// One with a `share` is approved; one without waits in Submission Review for an admin.
// Each links to its folder in content/sample-submissions, unless it has its own `url`.
// Notifies nobody and changes no quest.
// They have no sign-in account, so nobody can log in as them.
//   node scripts/sample-users.cjs           check only, write nothing
//   node scripts/sample-users.cjs --write   add the missing ones
//   node scripts/sample-users.cjs --remove  delete them and everything they own
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
require('ts-node').register({ transpileOnly: true });
const { createClient } = require('@supabase/supabase-js');
const { SHARES, awardFor } = require('../src/lib/points.ts');

const CONTENT = path.join(__dirname, '../../content');
const LINK = 'https://github.com/Salvius10/SkillSeeker/tree/sample/users/content/sample-submissions/';
const { users, submissions } = JSON.parse(fs.readFileSync(path.join(CONTENT, 'sample-users.json'), 'utf8'));
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function remove(ids) {
  // Comments, reactions and thread messages on their posts and submissions go with them (on delete cascade)
  for (const table of ['news_posts', 'badges', 'notifications', 'submissions', 'picks']) {
    await run(db.from(table).delete().in('user_id', ids));
  }
  await run(db.from('users').delete().in('id', ids));
}

async function add(people, plan) {
  await run(db.from('users').insert(people.map(u => ({
    id: u.id, name: u.name, team: u.team, email: `${u.key}.sample@example.com`, role: 'employee', password_hash: '',
  }))));

  for (const s of plan) {
    const mine = { user_id: s.userId, challenge_id: s.challenge };
    await run(db.from('picks').insert(mine));
    const [saved] = await run(db.from('submissions').insert({
      ...mine, content: s.url ?? LINK + s.folder, submission_type: s.type, team_member_ids: [s.userId], created_at: s.submitted,
    }).select('id'));
    if (!s.share) continue; // still picked and pending, as when someone has just submitted
    await run(db.from('submissions').update({ status: 'approved', reviewed_at: s.reviewed, points_awarded: s.award }).eq('id', saved.id));
    await run(db.rpc('increment_points', { user_id: s.userId, amount: s.award }));
    await run(db.from('picks').delete().match(mine));
    await run(db.from('news_posts').insert({ ...mine, title: s.title, content: s.feedback, points_awarded: s.award, created_at: s.reviewed }));
  }

  const badges = people.flatMap(u => {
    const won = plan.filter(s => s.userId === u.id && s.share).sort((a, b) => a.reviewed.localeCompare(b.reviewed));
    if (!won.length) return [];
    const urgent = won.find(s => s.priority === 'urgent');
    return [
      { user_id: u.id, badge_type: 'first_win', earned_at: won[0].reviewed },
      ...(urgent ? [{ user_id: u.id, badge_type: 'urgent_responder', earned_at: urgent.reviewed }] : []),
    ];
  });
  if (badges.length) await run(db.from('badges').insert(badges));
}

async function main() {
  if (process.argv.includes('--remove')) { await remove(users.map(u => u.id)); console.log('Sample users removed.'); return; }

  const [quests, people] = await Promise.all([run(db.from('challenges').select('*')), run(db.from('users').select('id, name'))]);
  const missing = users.filter(u => !people.some(p => p.id === u.id));
  if (!missing.length) { console.log('Every sample user is already there.'); return; }
  const ids = missing.map(u => u.id);
  const clash = missing.filter(u => people.some(p => p.name.toLowerCase() === u.name.toLowerCase()));
  if (clash.length) throw new Error(`A real person has this name: ${clash.map(u => u.name).join(', ')}`);

  const plan = submissions.filter(s => missing.some(u => u.key === s.user)).map(s => {
    const quest = quests.find(q => q.id === s.challenge);
    const user = users.find(u => u.key === s.user);
    const types = quest?.allowed_submission_types;
    if (!user || quest?.status !== 'open' || (s.share && !SHARES.includes(s.share)) || (types?.length && !types.includes(s.type))
      || !fs.existsSync(path.join(CONTENT, 'sample-submissions', s.folder)) || s.submitted < quest.created_at || (s.share && s.reviewed < s.submitted)) {
      throw new Error(`Submission "${s.folder}" does not fit its quest`);
    }
    return { ...s, userId: user.id, title: quest.title, priority: quest.priority, award: s.share ? awardFor(quest.points, s.share, quest.priority) : 0 };
  });
  for (const s of plan) console.log(`${s.user.padEnd(8)} ${String(s.award).padStart(4)} ${s.share ? `(${s.share}%)` : '(waiting for review)'}  ${s.type.padEnd(10)}  ${s.title}`);
  if (!process.argv.includes('--write')) { console.log('Checked only. Add --write to save.'); return; }

  try { await add(missing, plan); } catch (e) { await remove(ids); throw e; }

  const saved = await run(db.from('users').select('id, name, points').in('id', ids).order('points', { ascending: false }));
  for (const u of saved) {
    const want = plan.filter(s => s.userId === u.id).reduce((sum, s) => sum + s.award, 0);
    if (u.points !== want) throw new Error(`${u.name} has ${u.points} points, expected ${want}`);
  }
  console.log('Saved:', saved.map(u => `${u.name} ${u.points}`).join(', '));
}

main().catch(e => { console.error(e.message ?? e); process.exit(1); });

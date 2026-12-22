// Replaces every field of the challenges in content/challenges.csv, matched by id.
// Picks, submissions and news posts stay attached. Announces nothing to employees.
//   node scripts/import-challenges.cjs          check the file, write nothing
//   node scripts/import-challenges.cjs --write  back up the current rows, then write
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const { createClient } = require('@supabase/supabase-js');

const CONTENT = path.join(__dirname, '../../content');
const TYPES = ['text', 'github_url', 'presentation_url', 'folder_url'];

function parseCsv(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (ch === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else cell += ch;
  }
  if (quoted) throw new Error('Unclosed quote in the CSV');
  if (cell || rows.at(-1).length) rows.at(-1).push(cell); else rows.pop();
  return rows;
}

// Dates in the file are DD-MM-YYYY
function isoDate(value) {
  if (!value) return null;
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  const iso = m && `${m[3]}-${m[2]}-${m[1]}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (!m || isNaN(date) || date.toISOString().slice(0, 10) !== iso) throw new Error(`Bad due date: ${value}`);
  return iso;
}

function readChallenges() {
  const text = fs.readFileSync(path.join(CONTENT, 'challenges.csv'), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const [header, ...rows] = parseCsv(text);
  return rows.map(row => {
    if (row.length !== header.length) throw new Error(`Row "${row[1]}" has ${row.length} columns, expected ${header.length}`);
    const c = Object.fromEntries(header.map((name, i) => [name, row[i]]));
    c.points = Number(c.points);
    c.due_date = isoDate(c.due_date);
    c.allowed_submission_types = JSON.parse(c.allowed_submission_types);
    c.sample_files = JSON.parse(c.sample_files || '[]');
    // The same rules as routes/challenges.ts
    const ok = c.id && c.title && c.title.length <= 200 && c.description && c.description.length <= 5000
      && c.category && c.acceptance_criteria && c.output_format
      && Number.isInteger(c.points) && c.points >= 1 && c.points <= 10000
      && ['draft', 'open', 'closed'].includes(c.status) && ['normal', 'urgent'].includes(c.priority)
      && c.allowed_submission_types.length && c.allowed_submission_types.every(t => TYPES.includes(t));
    if (!ok) throw new Error(`"${c.title}" has a missing or invalid field`);
    return c;
  });
}

async function main() {
  const wanted = readChallenges();
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const load = async () => {
    const { data, error } = await db.from('challenges').select('*');
    if (error) throw error;
    return data;
  };

  const before = await load();
  const extra = before.filter(b => !wanted.some(w => w.id === b.id));
  if (extra.length) throw new Error(`Not in the file, delete these in the app first: ${extra.map(c => c.title).join(', ')}`);
  const lostFiles = before.filter(b => b.sample_files.length && !wanted.find(w => w.id === b.id).sample_files.length);
  if (lostFiles.length) throw new Error(`These would lose their sample files: ${lostFiles.map(c => c.title).join(', ')}`);

  for (const w of wanted) console.log(`${w.status.padEnd(6)} ${w.priority.padEnd(6)} ${String(w.points).padStart(4)}  ${w.due_date ?? 'no due date'}  ${w.category} | ${w.title}`);
  if (!process.argv.includes('--write')) { console.log('Checked only. Add --write to save.'); return; }

  const backup = path.join(CONTENT, `challenges.backup-${Date.now()}.json`);
  fs.writeFileSync(backup, JSON.stringify(before, null, 2));
  const { error } = await db.from('challenges').upsert(wanted);
  if (error) throw error;

  const after = await load();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const wrong = wanted.flatMap(w => {
    const saved = after.find(a => a.id === w.id) ?? {};
    return Object.keys(w)
      .filter(k => k === 'created_at' ? +new Date(w[k].replace(' ', 'T').replace(/\+00$/, 'Z')) !== +new Date(saved[k]) : !same(w[k], saved[k]))
      .map(k => `${w.title}: ${k}`);
  });
  if (wrong.length || after.length !== wanted.length) throw new Error(`Saved rows differ from the file: ${wrong.join(', ')}`);
  console.log(`Saved ${after.length} challenges; every field matches the file. Backup: ${backup}`);
}

main().catch(e => { console.error(e.message ?? e); process.exit(1); });

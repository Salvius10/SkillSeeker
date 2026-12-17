import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { getChallenges, getSubmissions } from '../../api/client';
import type { Challenge, Submission } from '../../types';
import { crewOf, type Crew } from '../../lib/crew';
import { missingFields } from '../../lib/draft';
import { dueText } from '../../lib/format';
import ChallengeDetails from '../../components/admin/ChallengeDetails';
import ChallengeIcon from '../../components/ChallengeIcon';
import { Empty, Loading, Notice, Status, Tabs } from '../../components/kit';
import { AvatarGroup, HoverList, morph, SPRING } from '../../components/smoothui';

type Filter = 'all' | 'open' | 'urgent' | 'draft' | 'closed';

const isUrgent = (c: Challenge) => c.status === 'open' && c.priority === 'urgent';

const FILTERS: Record<Filter, { label: string; match: (c: Challenge) => boolean }> = {
  all:    { label: 'All',    match: () => true },
  open:   { label: 'Open',   match: c => c.status === 'open' },
  urgent: { label: 'Urgent', match: isUrgent },
  draft:  { label: 'Drafts', match: c => c.status === 'draft' },
  closed: { label: 'Closed', match: c => c.status === 'closed' },
};

// Work waiting for a review comes first, then urgent, open, drafts and closed
const rank = (c: Challenge, crew: Crew) =>
  crew.review.length ? 0 : isUrgent(c) ? 1 : c.status === 'open' ? 2 : c.status === 'draft' ? 3 : 4;

/** The small line under a title. "Open" is the normal state, so it isn't spelled out. */
function RowNote({ challenge: c, crew }: { challenge: Challenge; crew: Crew }) {
  const missing = c.status === 'draft' ? missingFields(c).length : 0;
  return (
    <span className="meta">
      {crew.review.length > 0 && <span className="status status--orange">{crew.review.length} to review</span>}
      {isUrgent(c) && <Status kind="urgent" />}
      {c.status === 'draft' && <Status kind="draft" />}
      {c.status === 'closed' && <Status kind="closed" />}
      {c.category && <span>{c.category}</span>}
      {c.status === 'open' && <span>{dueText(c.due_date)}</span>}
      {c.status === 'draft' && <span>{missing ? `${missing} ${missing === 1 ? 'part' : 'parts'} to go` : 'Ready to publish'}</span>}
      {crew.finished.length > 0 && <span>{crew.finished.length} finished</span>}
    </span>
  );
}

export default function AllChallenges() {
  const [data, setData] = useState<{ challenges: Challenge[]; submissions: Submission[] } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = () => {
    setLoadError(false);
    return Promise.all([getChallenges({ includeDrafts: true }), getSubmissions()])
      .then(([challenges, submissions]) => setData({ challenges, submissions }))
      .catch(() => setLoadError(true));
  };

  useEffect(() => { load(); }, []);

  if (!data) {
    return loadError
      ? <Empty title="Could not load challenges" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading challenges…" />;
  }

  if (data.challenges.length === 0) {
    return (
      <Empty title="No challenges yet" action={<Link className="btn btn--primary" to="/admin/create">Create challenge</Link>}>
        Write one, save it as a draft if you need more time, then publish it to every employee.
      </Empty>
    );
  }

  const crews = new Map(data.challenges.map(c => [c.id, crewOf(c, data.submissions)]));
  const crew = (c: Challenge) => crews.get(c.id)!;
  const challenges = [...data.challenges].sort((a, b) => rank(a, crew(a)) - rank(b, crew(b)));
  const visible = challenges.filter(FILTERS[filter].match);
  const opened = challenges.find(c => c.id === openId);

  return (
    <>
      <div className="toolbar">
        <Tabs
          label="Show" value={filter} onChange={setFilter}
          options={(Object.keys(FILTERS) as Filter[])
            .map(f => ({ value: f, label: FILTERS[f].label, count: challenges.filter(FILTERS[f].match).length }))
            .filter(o => o.count > 0 || o.value === filter)}
        />
      </div>

      {loadError && <div style={{ marginBottom: 20 }}><Notice>Could not refresh the list. Reload the page to see the latest.</Notice></div>}

      {visible.length === 0 ? (
        <Empty title="Nothing here now" action={<button className="btn btn--secondary" onClick={() => setFilter('all')}>Show all challenges</button>} />
      ) : (
        <HoverList className="panel">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map(c => (
              <motion.li key={c.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING}>
                <button className={`crow${c.id === openId ? ' is-open' : ''}`} aria-haspopup="dialog" onClick={() => setOpenId(c.id)}>
                  <motion.span className="crow__card" layoutId={morph(c.id).card} style={{ borderRadius: 0 }} transition={SPRING} />
                  <ChallengeIcon challenge={c} layoutId={morph(c.id).icon} />
                  <span className="crow__main">
                    <motion.b layoutId={morph(c.id).title} layout="position" transition={SPRING}>{c.title || 'Untitled draft'}</motion.b>
                    <RowNote challenge={c} crew={crew(c)} />
                  </span>
                  <AvatarGroup max={3} people={[...crew(c).review, ...crew(c).working].flatMap(e => e.people)} />
                  {c.status !== 'draft' && <span className="crow__points"><b>{c.points.toLocaleString()}</b> pts</span>}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </HoverList>
      )}

      <AnimatePresence>
        {opened && <ChallengeDetails key={opened.id} challenge={opened} crew={crew(opened)} onChanged={load} onClose={() => setOpenId(null)} />}
      </AnimatePresence>
    </>
  );
}

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { getChallenges, getSubmissions } from '../../api/client';
import { useAppContext } from '../../context/AppContext';
import type { Challenge, Submission } from '../../types';
import { crewOf, type Crew } from '../../lib/crew';
import { dueText } from '../../lib/format';
import ChallengeDetails from '../../components/admin/ChallengeDetails';
import ChallengeIcon from '../../components/ChallengeIcon';
import { Empty, Loading, Notice, Status, UrgentTag } from '../../components/kit';
import { AvatarGroup, HoverList, morph, SPRING } from '../../components/smoothui';
import { Coins } from '../../components/pixel';

const isUrgent = (c: Challenge) => c.status === 'open' && c.priority === 'urgent';

// One list, no filters: work waiting for a review comes first, then urgent, open and closed.
// Drafts are on Create Quest.
const rank = (c: Challenge, crew: Crew) =>
  crew.review.length ? 0 : isUrgent(c) ? 1 : c.status === 'open' ? 2 : 3;

/** The small line under a title. "Open" is the normal state, so it isn't spelled out. */
function RowNote({ challenge: c, crew }: { challenge: Challenge; crew: Crew }) {
  return (
    <span className="meta">
      {crew.review.length > 0 && <span className="status status--orange">{crew.review.length} to review</span>}
      {c.status === 'closed' && <Status kind="closed" />}
      {c.category && <span>{c.category}</span>}
      {c.status === 'open' && <span>{dueText(c.due_date)}</span>}
      {crew.finished.length > 0 && <span>{crew.finished.length} finished</span>}
    </span>
  );
}

export default function AllChallenges() {
  const [data, setData] = useState<{ challenges: Challenge[]; submissions: Submission[] } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = () => {
    setLoadError(false);
    return Promise.all([getChallenges(), getSubmissions()])
      .then(([challenges, submissions]) => setData({ challenges, submissions }))
      .catch(() => setLoadError(true));
  };

  useEffect(() => { load(); }, []);

  // The top bar shows the points of every quest listed here (open and closed; drafts aren't listed)
  const { setQuestTotal } = useAppContext();
  const totalPoints = data?.challenges.reduce((sum, c) => sum + c.points, 0);
  const count = data?.challenges.length;
  useEffect(() => {
    setQuestTotal(totalPoints === undefined || count === undefined ? null : { points: totalPoints, count });
  }, [totalPoints, count, setQuestTotal]);
  useEffect(() => () => setQuestTotal(null), [setQuestTotal]);

  if (!data) {
    return loadError
      ? <Empty title="Could not load challenges" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading challenges…" />;
  }

  if (data.challenges.length === 0) {
    return (
      <Empty title="No challenges yet" action={<Link className="btn btn--primary" to="/admin/create">Create quest</Link>}>
        Write one in Create Quest. Drafts wait there until you publish them.
      </Empty>
    );
  }

  const crews = new Map(data.challenges.map(c => [c.id, crewOf(c, data.submissions)]));
  const crew = (c: Challenge) => crews.get(c.id)!;
  const challenges = [...data.challenges].sort((a, b) => rank(a, crew(a)) - rank(b, crew(b)));
  const opened = challenges.find(c => c.id === openId);

  return (
    <>
      {loadError && <div style={{ marginBottom: 20 }}><Notice>Could not refresh the list. Reload the page to see the latest.</Notice></div>}

      <HoverList className="panel">
        <AnimatePresence initial={false} mode="popLayout">
          {challenges.map(c => (
            <motion.li key={c.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={SPRING}>
              <button className={`crow${c.id === openId ? ' is-open' : ''}`} aria-haspopup="dialog" onClick={() => setOpenId(c.id)}>
                <motion.span className="crow__card" layoutId={morph(c.id).card} style={{ borderRadius: 0 }} transition={SPRING} />
                <ChallengeIcon challenge={c} layoutId={morph(c.id).icon} />
                <span className="crow__main">
                  <motion.b layoutId={morph(c.id).title} layout="position" transition={SPRING}>{c.title}{isUrgent(c) && <UrgentTag />}</motion.b>
                  <RowNote challenge={c} crew={crew(c)} />
                </span>
                <AvatarGroup max={3} people={[...crew(c).review, ...crew(c).working].flatMap(e => e.people)} />
                <span className="crow__points"><Coins value={c.points} /></span>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </HoverList>

      <AnimatePresence>
        {opened && <ChallengeDetails key={opened.id} challenge={opened} crew={crew(opened)} onChanged={load} onClose={() => setOpenId(null)} />}
      </AnimatePresence>
    </>
  );
}

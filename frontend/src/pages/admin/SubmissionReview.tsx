import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from '../../components/icons';
import { getChallenges, getSubmissions, reviewSubmission } from '../../api/client';
import type { Challenge, Submission } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { crewOf, crewSize } from '../../lib/crew';
import { apiError, bonusFor, plural, pointsFor, SHARES, timeAgo } from '../../lib/format';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import { Avatar, Choices, Empty, Loading, Meta, Notice } from '../../components/kit';
import { Coins } from '../../components/pixel';

type Decision = 'approved' | 'rejected';

const SHARE_OPTIONS = SHARES.map(n => ({ key: String(n), label: `${n}%` }));

/** `attempts`: how many people or teams took the challenge on. Alone gets full points; otherwise the admin picks a share. `bonus`: added on top for an urgent challenge. */
function ReviewCard({ submission: s, attempts, bonus, onDone }: { submission: Submission; attempts: number; bonus: number; onDone: () => void }) {
  const shared = attempts > 1;
  const points = s.challenge?.points ?? 0;
  const [picked, setPicked] = useState<number | null>(null);
  const share = shared ? picked : 100;
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState<Decision | null>(null);
  const [error, setError] = useState('');
  const isLink = /^https?:\/\/\S+$/i.test(s.content.trim());

  const review = async (decision: Decision) => {
    if (decision === 'approved' && share === null) { setError('Choose 100%, 75% or 50% before you approve.'); return; }
    setError('');
    setBusy(decision);
    try { await reviewSubmission(s.id, decision, feedback, decision === 'approved' ? share! : undefined); onDone(); }
    catch (e) { setError(apiError(e, 'Could not save the review. Try again.')); setBusy(null); }
  };

  return (
    <article className="panel review">
      <div>
        <h2>{s.challenge?.title ?? 'Deleted challenge'}</h2>
        <div className="who">
          <Avatar name={s.user?.name} />
          <div>
            <b>{s.user?.name ?? 'Unknown'}</b>
            <Meta items={[s.user?.team, timeAgo(s.created_at)]} />
          </div>
        </div>
        {isLink ? (
          <a className="link url" href={s.content.trim()} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden /><span>{s.content.trim()}<span className="sr-only"> (opens in a new tab)</span></span>
          </a>
        ) : <p className="prose">{s.content}</p>}
        <div style={{ marginTop: 16 }}>
          <Meta items={[
            SUBMISSION_FORMATS.find(f => f.key === s.submission_type)?.label ?? 'Text',
            points > 0 && <>Worth {shared && 'up to '}<Coins value={points} />{bonus > 0 && ` + ${bonus} urgent bonus`}</>,
          ]} />
        </div>
      </div>
      <div>
        {shared && (
          <div className="field">
            <span className="field__label">Points to give</span>
            <Choices label="Points to give" options={SHARE_OPTIONS} selected={picked === null ? [] : [String(picked)]} onToggle={key => { setPicked(Number(key)); setError(''); }} />
            <span className="field__hint">
              {picked === null ? `${plural(attempts, 'person or team', 'people or teams')} took this on.` : `Gives ${pointsFor(points, picked).toLocaleString()} of ${points.toLocaleString()} points${bonus > 0 ? `, plus the ${bonus} urgent bonus: ${(pointsFor(points, picked) + bonus).toLocaleString()} in total` : ''}.`}
            </span>
          </div>
        )}
        <label className="field" style={{ flex: 1 }}>
          <span className="field__label">Feedback<span> (optional)</span></span>
          <textarea className="input" value={feedback} onChange={e => setFeedback(e.target.value)} />
        </label>
        {error && <Notice>{error}</Notice>}
        <div className="btn-row">
          <button className="btn btn--primary" disabled={!!busy} onClick={() => review('approved')}>{busy === 'approved' ? 'Approving…' : 'Approve'}</button>
          <button className="btn btn--secondary" disabled={!!busy} onClick={() => review('rejected')}>{busy === 'rejected' ? 'Sending…' : 'Ask for revision'}</button>
        </div>
      </div>
    </article>
  );
}

export default function SubmissionReview() {
  const { decrementPending } = useAppContext();
  const [data, setData] = useState<{ challenges: Challenge[]; submissions: Submission[] } | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = () => {
    setLoadError(false);
    return Promise.all([getChallenges(), getSubmissions()])
      .then(([challenges, submissions]) => setData({ challenges, submissions }))
      .catch(() => setLoadError(true));
  };

  useEffect(() => { load(); }, []);

  if (!data) {
    return loadError
      ? <Empty title="Could not load submissions" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading submissions…" />;
  }

  const pending = data.submissions.filter(s => s.status === 'pending');
  const attempts = new Map(data.challenges.map(c => [c.id, crewSize(crewOf(c, data.submissions))]));

  const bonuses = new Map(data.challenges.map(c => [c.id, bonusFor(c.priority)]));

  if (pending.length === 0) {
    return (
      <Empty title="Nothing to review" action={<Link className="btn btn--secondary" to="/admin/challenges">Go to All Quests</Link>}>
        New submissions and revisions show up here.
      </Empty>
    );
  }

  return (
    <div className="stack">
      {loadError && <Notice>Could not refresh the list. Reload the page to see the latest.</Notice>}
      {pending.map(s => (
        <ReviewCard
          key={s.id}
          submission={s}
          attempts={attempts.get(s.challenge_id) ?? 1}
          bonus={bonuses.get(s.challenge_id) ?? 0}
          onDone={() => {
            // Off the list at once; the reload brings its real state
            setData(prev => ({ ...prev!, submissions: prev!.submissions.map(x => x.id === s.id ? { ...x, status: 'approved' } : x) }));
            decrementPending();
            load();
          }}
        />
      ))}
    </div>
  );
}

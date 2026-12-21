import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from '../../components/icons';
import { getSubmissions, reviewSubmission } from '../../api/client';
import type { Submission } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { apiError, timeAgo } from '../../lib/format';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import { Avatar, Empty, Loading, Meta, Notice } from '../../components/kit';
import { Coins } from '../../components/pixel';

type Decision = 'approved' | 'rejected';

function ReviewCard({ submission: s, onDone }: { submission: Submission; onDone: () => void }) {
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState<Decision | null>(null);
  const [error, setError] = useState('');
  const isLink = /^https?:\/\/\S+$/i.test(s.content.trim());

  const review = async (decision: Decision) => {
    setError('');
    setBusy(decision);
    try { await reviewSubmission(s.id, decision, feedback); onDone(); }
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
          {/* Later finishers get a share of the points, worked out by the API on approval */}
          <Meta items={[
            SUBMISSION_FORMATS.find(f => f.key === s.submission_type)?.label ?? 'Text',
            s.challenge?.points && <>Worth up to <Coins value={s.challenge.points} /></>,
          ]} />
        </div>
      </div>
      <div>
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
  const [submissions, setSubmissions] = useState<Submission[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = () => {
    setLoadError(false);
    return getSubmissions()
      .then((all: Submission[]) => setSubmissions(all.filter(s => s.status === 'pending')))
      .catch(() => setLoadError(true));
  };

  useEffect(() => { load(); }, []);

  if (!submissions) {
    return loadError
      ? <Empty title="Could not load submissions" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading submissions…" />;
  }

  if (submissions.length === 0) {
    return (
      <Empty title="Nothing to review" action={<Link className="btn btn--secondary" to="/admin/challenges">Go to All Challenges</Link>}>
        New submissions and revisions show up here.
      </Empty>
    );
  }

  return (
    <div className="stack">
      {loadError && <Notice>Could not refresh the list. Reload the page to see the latest.</Notice>}
      {submissions.map(s => (
        <ReviewCard
          key={s.id}
          submission={s}
          onDone={() => {
            setSubmissions(prev => prev!.filter(x => x.id !== s.id));
            decrementPending();
            load();
          }}
        />
      ))}
    </div>
  );
}

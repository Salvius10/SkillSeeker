import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from '../../components/icons';
import { getChallenges, getSubmissions, reviewSubmission } from '../../api/client';
import type { Challenge, Submission } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { crewOf, crewSize } from '../../lib/crew';
import { apiError, bonusFor, plural, pointsFor, SHARES, timeAgo } from '../../lib/format';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import ChallengeIcon from '../../components/ChallengeIcon';
import { Empty, Loading, Meta, Notice, UrgentTag } from '../../components/kit';
import { CHEST, CHEST_OPEN, Coins, Sprite } from '../../components/pixel';

type Decision = 'approved' | 'rejected';

const CHEER_MS = 1600; // how long the result shows before the card leaves the list

/** One of the quest's own fields, to check the work against. Lines written as "- something" become a list. */
function Brief({ title, text }: { title: string; text?: string }) {
  const blocks: (string | string[])[] = []; // a paragraph, or the items of a list
  for (const line of (text ?? '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const item = /^[-*•]\s+(.*)/.exec(line)?.[1];
    const last = blocks[blocks.length - 1];
    if (!item) blocks.push(line);
    else if (Array.isArray(last)) last.push(item);
    else blocks.push([item]);
  }
  if (!blocks.length) return null;
  return (
    <details className="brief" open>
      <summary>{title}</summary>
      {blocks.map((b, i) => Array.isArray(b) ? <ul key={i}>{b.map((item, j) => <li key={j}>{item}</li>)}</ul> : <p key={i}>{b}</p>)}
    </details>
  );
}

/** `attempts`: how many people or teams took the challenge on. Alone gets full points; otherwise the admin picks a share. */
function ReviewCard({ submission: s, challenge, attempts, onDone }: { submission: Submission; challenge?: Challenge; attempts: number; onDone: () => void }) {
  const shared = attempts > 1;
  const points = s.challenge?.points ?? 0;
  const bonus = bonusFor(challenge?.priority ?? 'normal'); // added on top for an urgent challenge
  const [picked, setPicked] = useState<number | null>(null);
  const share = shared ? picked : 100;
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState<Decision | null>(null);
  const [done, setDone] = useState<Decision | null>(null);
  const [error, setError] = useState('');
  const content = s.content.trim();
  const isLink = /^https?:\/\/\S+$/i.test(content);
  const name = s.user?.name ?? 'Unknown';
  const teamSize = s.team_member_ids?.length ?? 1;
  const award = (percent: number) => pointsFor(points, percent) + bonus;
  const won = done === 'approved';

  const review = async (decision: Decision) => {
    if (decision === 'approved' && share === null) { setError('Choose a reward before you approve.'); return; }
    setError('');
    setBusy(decision);
    try { await reviewSubmission(s.id, decision, feedback, decision === 'approved' ? share! : undefined); }
    catch (e) { setError(apiError(e, 'Could not save the review. Try again.')); setBusy(null); return; }
    setDone(decision);
    setTimeout(onDone, CHEER_MS);
  };

  return (
    <article className="panel review" aria-label={`${s.challenge?.title ?? 'Deleted challenge'}, by ${name}`}>
      <div className="review__work">
        <div className="review__quest">
          {challenge && <ChallengeIcon challenge={challenge} />}
          <div>
            <h2>{s.challenge?.title ?? 'Deleted challenge'}</h2>
            <Meta items={[<b>{name}</b>, s.user?.team, teamSize > 1 && `Team of ${teamSize}`, timeAgo(s.created_at), bonus > 0 && <UrgentTag />]} />
          </div>
        </div>

        <div className="loot">
          <Sprite art={won ? CHEST_OPEN : CHEST} scale={3} className="loot__chest" />
          <div>
            <b>{SUBMISSION_FORMATS.find(f => f.key === s.submission_type)?.label ?? 'Text'}</b>
            {isLink && <span className="loot__url" title={content}>{content.replace(/^https?:\/\/(www\.)?/i, '')}</span>}
          </div>
          {isLink && (
            <a className="btn btn--sm btn--secondary" href={content} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden />Open work<span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          {!isLink && <p className="prose">{s.content}</p>}
        </div>

        <Brief title="Acceptance criteria" text={challenge?.acceptance_criteria} />
        <Brief title="Output format" text={challenge?.output_format} />
      </div>

      <div className="review__decide">
        {done ? (
          <div className="review__result" role="status">
            {won ? <><b>Approved!</b><Coins value={award(share!)} sign="+" scale={2} /><p>{teamSize > 1 ? `Split between the ${teamSize} people on the team.` : `Added to ${name}’s total.`}</p></>
              : <><b>Sent back</b><p>{name} can revise the work and send it again.</p></>}
          </div>
        ) : (
          <>
            <div className="field">
              <span className="field__label">Reward</span>
              {shared ? (
                <div className="rewards" role="group" aria-label="Reward">
                  {SHARES.map(n => (
                    <button key={n} type="button" className="reward" aria-pressed={picked === n} onClick={() => { setPicked(n); setError(''); }}>
                      <span>{n}%</span><Coins value={award(n)} />
                    </button>
                  ))}
                </div>
              ) : <div className="reward reward--only"><span>Full points</span><Coins value={award(100)} scale={2} /></div>}
              <span className="field__hint">
                {shared ? `${plural(attempts, 'person or team', 'people or teams')} took this on.` : 'Nobody else took this on.'}
                {bonus > 0 && ` Includes the ${bonus} urgent bonus.`}
                {teamSize > 1 && ` Split between ${teamSize} people.`}
              </span>
            </div>
            <label className="field review__feedback">
              <span className="field__label">Feedback<span> (optional)</span></span>
              <textarea className="input" value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="What went well, or what to change" />
            </label>
            {error && <Notice>{error}</Notice>}
            <div className="review__buttons">
              <button className="btn btn--primary" disabled={!!busy} onClick={() => review('approved')}>{busy === 'approved' ? 'Approving…' : 'Approve'}</button>
              <button className="btn btn--secondary" disabled={!!busy} onClick={() => review('rejected')}>{busy === 'rejected' ? 'Sending…' : 'Ask for revision'}</button>
            </div>
          </>
        )}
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
  const quests = new Map(data.challenges.map(c => [c.id, { challenge: c, attempts: crewSize(crewOf(c, data.submissions)) }]));
  const oldest = pending.map(s => s.created_at).sort()[0];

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
      <p className="queue">
        <Sprite art={CHEST} scale={2} />
        <span><b>{plural(pending.length, 'submission')} to review.</b> {pending.length > 1 && `Oldest: ${timeAgo(oldest)}.`}</span>
      </p>
      {pending.map(s => (
        <ReviewCard
          key={s.id}
          submission={s}
          challenge={quests.get(s.challenge_id)?.challenge}
          attempts={quests.get(s.challenge_id)?.attempts ?? 1}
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

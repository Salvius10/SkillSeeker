import { useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteChallenge } from '../../api/client';
import type { Challenge } from '../../types';
import { missingFields } from '../../lib/draft';
import { apiError, plural, shortDate } from '../../lib/format';
import ChallengeIcon from '../ChallengeIcon';
import { Empty, Loading, Notice } from '../kit';

interface Props {
  drafts: Challenge[] | null;
  loadError: boolean;
  openId: string | null; // the draft in the form right now
  onRetry: () => void;
  onContinue: () => void;
  onDeleted: (id: string) => void;
}

/** Saved drafts, on the Create Challenge page. Employees never see these. */
export default function DraftList({ drafts, loadError, openId, onRetry, onContinue, onDeleted }: Props) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!drafts) {
    return loadError
      ? <Empty title="Could not load your drafts" action={<button className="btn btn--primary" onClick={onRetry}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading drafts…" />;
  }
  if (drafts.length === 0) {
    return <Empty title="No drafts">Save a draft from the form and it waits here until you publish it.</Empty>;
  }

  const remove = async (id: string) => {
    setError('');
    setBusy(true);
    try {
      await deleteChallenge(id);
      setConfirming(null);
      onDeleted(id);
    } catch (e) {
      setError(apiError(e, 'Could not delete the draft. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {error && <div style={{ marginBottom: 16 }}><Notice>{error}</Notice></div>}
      <ul className="panel rows drafts">
        {drafts.map(d => {
          const missing = missingFields(d).length;
          const title = d.title.trim() || 'Untitled draft';
          return (
            <li key={d.id} className="draft">
              <ChallengeIcon challenge={d} />
              <div className="draft__main">
                <Link className="draft__title" to={`/admin/create?draft=${d.id}`} onClick={onContinue}>{title}</Link>
                <span className="meta">
                  <span>{missing ? `${plural(missing, 'part')} to go` : 'Ready to publish'}</span>
                  <span>Started {shortDate(d.created_at)}</span>
                  {d.id === openId && <span>Open in the form</span>}
                </span>
              </div>
              <div className="btn-row">
                {confirming === d.id ? (
                  <>
                    <button className="btn btn--danger btn--sm" disabled={busy} onClick={() => remove(d.id)}>{busy ? 'Deleting…' : 'Delete draft'}</button>
                    <button className="btn btn--secondary btn--sm" autoFocus onClick={() => setConfirming(null)}>Keep it</button>
                  </>
                ) : (
                  <>
                    <Link className="btn btn--secondary btn--sm" to={`/admin/create?draft=${d.id}`} onClick={onContinue} aria-label={`Continue ${title}`}>Continue</Link>
                    <button className="btn btn--quiet btn--sm" onClick={() => setConfirming(d.id)} aria-label={`Delete ${title}`}>Delete</button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { deleteChallenge, updateChallenge } from '../../api/client';
import type { Challenge } from '../../types';
import type { Crew, Entry } from '../../lib/crew';
import { missingFields } from '../../lib/draft';
import { apiError, daysLeft, dueText, ordinal, plural, prizeText, shortDate } from '../../lib/format';
import ChallengeHead from '../ChallengeHead';
import Dialog from '../Dialog';
import { Avatar, Fact, Notice, Status } from '../kit';
import { Switch } from '../smoothui';
import EditChallenge from './EditChallenge';

const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

function Entries({ entries, note }: { entries: Entry[]; note?: (index: number) => string }) {
  return (
    <ul className="people">
      {entries.map((e, i) => (
        <li key={e.id} className="person">
          <Avatar name={e.people[0].name} size="sm" />
          <span>{e.people.map(p => p.name).join(', ')}{e.extra > 0 && ` and ${plural(e.extra, 'teammate')}`}{note && <small> {note(i)}</small>}</span>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  challenge: Challenge;
  crew: Crew;
  onChanged: () => Promise<unknown>;
  onClose: () => void;
}

/** One challenge, opened from the list: who is on it, and everything an admin can do to it. */
export default function ChallengeDetails({ challenge: c, crew, onChanged, onClose }: Props) {
  const titleId = useId();
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isOpen = c.status === 'open';
  const isDraft = c.status === 'draft';
  const entries = c.entry_count ?? 0;
  const missing = missingFields(c);
  const days = c.due_date ? daysLeft(c.due_date) : null;

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setError('');
    setBusy(true);
    try { await action(); await onChanged(); }
    catch (e) { setError(apiError(e, fallback)); }
    finally { setBusy(false); }
  };

  let body: ReactNode;
  if (mode === 'edit') {
    body = <EditChallenge challenge={c} onCancel={() => setMode('view')} onSaved={() => { setMode('view'); onChanged(); }} />;
  } else {
    body = (
      <>
        <div className="dialog__body detail">
          {c.description && <p className="prose">{c.description}</p>}
          <dl className="facts">
            {isDraft ? (
              <Fact label="Still needed">{missing.length ? sentence(missing.join(', ')) : 'Nothing, it’s ready to publish'}</Fact>
            ) : (
              <>
                <Fact label="Points">{prizeText(c.points, isOpen ? c.approved_count ?? 0 : 0)}</Fact>
                <Fact label="Due">{c.due_date ? `${shortDate(c.due_date)}${isOpen && days !== null && days > 1 ? `, ${days} days left` : ''}` : dueText(null)}</Fact>
                {(crew.working.length > 0 || (!crew.review.length && !crew.finished.length)) && (
                  <Fact label="Working on it">{crew.working.length ? <Entries entries={crew.working} /> : isOpen ? 'Nobody yet' : 'Nobody'}</Fact>
                )}
                {crew.review.length > 0 && <Fact label="To review"><Entries entries={crew.review} /></Fact>}
                {crew.finished.length > 0 && <Fact label="Finished"><Entries entries={crew.finished} note={i => ordinal(i + 1)} /></Fact>}
                <Fact label="Open to employees">
                  <Switch
                    checked={isOpen} label="Open to employees" disabled={busy}
                    onChange={open => run(() => updateChallenge(c.id, { status: open ? 'open' : 'closed' }), `Could not ${open ? 'reopen' : 'close'} it. Try again.`)}
                  />
                </Fact>
              </>
            )}
          </dl>
        </div>

        <div className="dialog__foot">
          {error && <Notice>{error}</Notice>}
          {mode === 'delete' ? (
            <>
              <Notice tone="warn">
                {entries > 0
                  ? `This also deletes ${plural(entries, 'submission')}, with the threads and news posts.${isOpen ? ' To stop new work but keep the record, close it instead.' : ''}`
                  : 'This can’t be undone.'}
              </Notice>
              <button className="btn btn--danger" disabled={busy} onClick={() => run(() => deleteChallenge(c.id), 'Could not delete it. Try again.')}>{busy ? 'Deleting…' : 'Delete challenge'}</button>
              <button className="btn btn--secondary" autoFocus onClick={() => setMode('view')}>Keep it</button>
            </>
          ) : (
            <>
              {isDraft && <Link className="btn btn--primary" to={`/admin/create?draft=${c.id}`}>Continue draft</Link>}
              {crew.review.length > 0 && <Link className="btn btn--primary" to="/admin/review">Review work</Link>}
              {!isDraft && <button className="btn btn--secondary" onClick={() => setMode('edit')}>Edit</button>}
              <button className="btn btn--quiet dialog__end" onClick={() => setMode('delete')}>Delete</button>
            </>
          )}
        </div>
      </>
    );
  }

  return (
    <Dialog labelledBy={titleId} morphId={c.id} onClose={onClose}>
      <div className="dialog__panel">
        <ChallengeHead challenge={c} titleId={titleId} morphs onClose={onClose}>
          {isDraft && <Status kind="draft" />}
          {c.status === 'closed' && <Status kind="closed" />}
          {isOpen && c.priority === 'urgent' && <Status kind="urgent" />}
          <span>{c.category}</span>
          <span>{isDraft ? 'Only admins can see it' : `Posted ${shortDate(c.created_at)}`}</span>
        </ChallengeHead>
        {body}
      </div>
    </Dialog>
  );
}

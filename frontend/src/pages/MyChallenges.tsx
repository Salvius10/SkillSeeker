import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getChallenges, getMyPicks, getMySubmissions, unpickChallenge, withMySubmissions } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Challenge, Submission } from '../types';
import { apiError, dueText, myShare } from '../lib/format';
import { openBonus } from '../components/ChallengeCard';
import ChallengeModal from '../components/ChallengeModal';
import SubmissionThread from '../components/SubmissionThread';
import { Earned, Empty, Loading, Notice, Points } from '../components/kit';

type MySubmission = Submission & { team_member_ids?: string[] | null };

const GROUPS = [
  { title: 'To submit',      status: undefined },
  { title: 'Needs revision', status: 'rejected' },
  { title: 'In review',      status: 'pending' },
  { title: 'Approved',       status: 'approved' },
] as const;

export default function MyChallenges() {
  const { user, isAdmin } = useAuth();
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<MySubmission[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [unpicking, setUnpicking] = useState<string | null>(null);
  const [unpickError, setUnpickError] = useState<{ id: string; message: string } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);

  const load = async () => {
    setLoadError(false);
    try {
      const [all, mine, subs] = await Promise.all([getChallenges(), getMyPicks(), getMySubmissions()]);
      setPicks(mine);
      setSubmissions(subs);
      // The API removes the pick once work is approved, so a submission counts too
      setChallenges((isAdmin ? withMySubmissions(all, subs) : all).filter((c: Challenge) => mine.includes(c.id) || c.my_submission_status));
    } catch {
      setLoadError(true);
    }
  };

  useEffect(() => { load(); }, []);

  if (!challenges) {
    return loadError
      ? <Empty title="Could not load your challenges" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading your challenges…" />;
  }

  if (challenges.length === 0) {
    return (
      <Empty title="You haven’t picked a challenge yet" action={<Link className="btn btn--primary" to="/challenges">Browse challenges</Link>}>
        Pick one and follow it here, from submission to approval.
      </Empty>
    );
  }

  const unpick = async (id: string) => {
    setUnpickError(null);
    setUnpicking(id);
    try { await unpickChallenge(id); await load(); }
    catch (e) { setUnpickError({ id, message: apiError(e, 'Could not unpick. Try again.') }); }
    finally { setUnpicking(null); }
  };

  const opened = challenges.find(c => c.id === openId);
  const thread = challenges.find(c => c.id === threadId);

  return (
    <div className="stack" style={{ gap: 32 }}>
      {loadError && <Notice>Could not refresh the list. Reload the page to see the latest.</Notice>}

      {GROUPS.map(({ title, status }) => {
        const items = challenges.filter(c => (c.my_submission_status ?? undefined) === status);
        return items.length > 0 && (
          <section key={title}>
            <h2 className="section-title">{title}<span>{items.length}</span></h2>
            <ul className="panel rows">
              {items.map(c => {
                const earned = myShare(submissions.find(s => s.id === c.my_submission_id));
                return (
                  <li key={c.id} className="item">
                    <div>
                      <h3><button type="button" className="row-title" onClick={() => setOpenId(c.id)}>{c.title}</button></h3>
                      <div className="meta">
                        <span>{c.category}</span>
                        {status !== 'approved' && <span>{dueText(c.due_date)}</span>}
                        {openBonus(c) > 0 && <span>+{openBonus(c)} extra points, urgent</span>}
                        {c.status === 'closed' && status !== 'approved' && <span>Closed</span>}
                      </div>
                    </div>
                    {status !== 'approved' ? <Points value={c.points} />
                      : earned !== null && <Earned value={earned} />}
                    <div className="btn-row">
                      {!status && (
                        <>
                          <button className="btn btn--quiet btn--sm" disabled={unpicking === c.id} onClick={() => unpick(c.id)}>{unpicking === c.id ? 'Unpicking…' : 'Unpick'}</button>
                          <button className="btn btn--primary btn--sm" onClick={() => setOpenId(c.id)}>Open and submit</button>
                        </>
                      )}
                      {status && c.my_submission_id && (
                        <button className={`btn btn--sm ${status === 'rejected' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setThreadId(c.id)}>
                          {status === 'rejected' ? 'See feedback' : 'View thread'}
                        </button>
                      )}
                    </div>
                    {unpickError?.id === c.id && <Notice>{unpickError.message}</Notice>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {opened && (
        <ChallengeModal
          challenge={opened}
          currentUserId={user?.id ?? ''}
          isPicked={picks.includes(opened.id)}
          onUnpick={async () => { await unpickChallenge(opened.id); setOpenId(null); await load(); }}
          onSubmitted={() => { setOpenId(null); load(); }}
          onOpenThread={() => { setThreadId(opened.id); setOpenId(null); }}
          onClose={() => setOpenId(null)}
        />
      )}

      {thread?.my_submission_id && <SubmissionThread challenge={thread} onClose={() => { setThreadId(null); load(); }} />}
    </div>
  );
}

import { useEffect, useId, useState, type FormEvent } from 'react';
import { Check, Copy } from './icons';
import type { Challenge, ChallengeTeam } from '../types';
import { getChallengeTeam, getTeamInviteCode, submitChallenge } from '../api/client';
import { apiError, dueText } from '../lib/format';
import { Avatar, Fact, Notice, Status } from './kit';
import ChallengeHead from './ChallengeHead';
import { ChallengeTags, openBonus } from './ChallengeCard';
import SampleList from './SampleList';
import Dialog from './Dialog';
import SubmitForm from './SubmitForm';

interface Props {
  challenge: Challenge;
  currentUserId: string;
  isPicked: boolean;
  onPick?: () => Promise<void>;
  onUnpick?: () => Promise<void>;
  onJoinTeam?: (inviteCode: string) => Promise<void>;
  onSubmitted?: () => void;
  onOpenThread?: () => void;
  onClose: () => void;
  morphs?: boolean; // grow out of this challenge's card, see Dialog
  preview?: boolean; // admin preview: same panel outside a dialog, actions shown but inactive
}

const SECTIONS = [
  ['Description', 'description'],
  ['Acceptance criteria', 'acceptance_criteria'],
  ['Output format', 'output_format'],
  ['Notes', 'notes'],
] as const;

export default function ChallengeModal({
  challenge, currentUserId, isPicked, onPick, onUnpick, onJoinTeam, onSubmitted, onOpenThread, onClose, morphs = false, preview = false,
}: Props) {
  const titleId = useId();
  const submission = challenge.my_submission_status;
  const isOpen = challenge.status === 'open';
  const bonus = openBonus(challenge);
  const canPick = !isPicked && !submission && isOpen;
  const canSubmit = isPicked && !submission;

  const [busy, setBusy] = useState<'pick' | 'unpick' | 'team' | 'join' | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false); // the submit form is open
  const [joining, setJoining] = useState(false); // the invite code field is open
  const [joinCode, setJoinCode] = useState('');
  const [team, setTeam] = useState<ChallengeTeam | null>(null);
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [copied, setCopied] = useState(false);

  const loadTeam = () => getChallengeTeam(challenge.id).then(res => { setTeam(res.team); setMembers(res.members); });

  useEffect(() => {
    if (canSubmit && !preview) loadTeam().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.id, canSubmit]);

  const run = async (kind: typeof busy, action: (() => Promise<unknown>) | undefined, fallback: string) => {
    if (!action) return;
    setError('');
    setBusy(kind);
    try { await action(); } catch (e) { setError(apiError(e, fallback)); } finally { setBusy(null); }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (joinCode.trim()) run('join', () => onJoinTeam!(joinCode.trim()), 'Could not join. Check the code and try again.');
  };

  const copyCode = () => navigator.clipboard.writeText(team!.invite_code!).then(() => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  });

  const panel = (
    <div className={`dialog__panel${preview ? ' dialog__panel--static' : ''}`}>
      {/* The same line of tags as on the card */}
      <ChallengeHead challenge={challenge} titleId={titleId} morphs={morphs} closeDisabled={preview} onClose={onClose}>
        <ChallengeTags challenge={challenge}>
          {!isOpen && <Status kind="closed" />}
          {submission ? <Status kind={submission} /> : isPicked && <Status kind="picked" />}
        </ChallengeTags>
      </ChallengeHead>
      <div className="dialog__body detail">
        <dl className="facts">
          <Fact label="Points">
            {challenge.points.toLocaleString()}
            {bonus > 0 && ` + ${bonus} extra because it is urgent, so up to ${(challenge.points + bonus).toLocaleString()} in total`}
            {isOpen && submission !== 'approved' && `. If several people take it on, the admin gives each approved submission 100%, 75% or 50%${bonus > 0 ? ` of the ${challenge.points.toLocaleString()}, and everyone approved gets the full ${bonus} extra` : ''}.`}
          </Fact>
          <Fact label="Due">{dueText(challenge.due_date).replace(/^Due /, '')}</Fact>
          <Fact label="Picked by">
            {challenge.pickers?.length ? (
              <ul className="people">
                {challenge.pickers.map(p => (
                  <li key={p.id} className="person">
                    <Avatar name={p.name} me={p.id === currentUserId} size="sm" />
                    {p.id === currentUserId ? 'You' : p.name}
                  </li>
                ))}
              </ul>
            ) : 'Nobody yet'}
          </Fact>
        </dl>

        {SECTIONS.map(([label, key]) => challenge[key] && (
          <section key={key}>
            <h3>{label}</h3>
            <p className="prose">{challenge[key]}</p>
          </section>
        ))}

        <SampleList challenge={challenge} preview={preview} />

        {canSubmit && !submitting && (
          <section className="box">
            <h3>{team ? 'Your team' : 'Working with someone?'}</h3>
            {!team ? (
              <>
                <p>Share an invite code and submit as one team. The points are split evenly.</p>
                <button
                  className="btn btn--secondary btn--sm" style={{ marginTop: 12 }} disabled={!!busy}
                  onClick={() => run('team', async () => { await getTeamInviteCode(challenge.id); await loadTeam(); }, 'Could not create an invite code. Try again.')}
                >
                  {busy === 'team' ? 'Creating…' : 'Create invite code'}
                </button>
              </>
            ) : (
              <>
                <p>{members.map(m => m.id === currentUserId ? 'You' : m.name).join(', ')}</p>
                {team.invite_code && (
                  <button className="btn btn--secondary btn--sm" style={{ marginTop: 12 }} onClick={copyCode} aria-label={`Copy invite code ${team.invite_code}`}>
                    {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                    <span className="code">{team.invite_code}</span>{copied ? 'Copied' : 'Copy code'}
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {canSubmit && submitting && (
          <SubmitForm
            title="Submit your work"
            submitLabel="Submit work"
            allowedTypes={challenge.allowed_submission_types}
            onSubmit={async (content, type) => { await submitChallenge(challenge.id, content, type); onSubmitted?.(); }}
            onCancel={() => setSubmitting(false)}
          />
        )}
      </div>

      {(canPick || (canSubmit && !submitting) || (submission && challenge.my_submission_id) || error) && (
        <div className="dialog__foot">
          {error && <Notice>{error}</Notice>}

          {canPick && !joining && (
            <>
              <button className="btn btn--primary" disabled={!!busy || preview} onClick={() => run('pick', onPick, 'Could not pick this challenge. Try again.')}>
                {busy === 'pick' ? 'Picking…' : 'Pick challenge'}
              </button>
              {onJoinTeam && <button className="btn btn--quiet" disabled={preview} onClick={() => setJoining(true)}>Join with a code</button>}
            </>
          )}
          {canPick && joining && (
            <form className="code-form" onSubmit={join}>
              <label className="field__label" htmlFor={`${titleId}-code`}>Invite code</label>
              <input id={`${titleId}-code`} className="input" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} maxLength={8} autoFocus autoComplete="off" />
              <button className="btn btn--primary" disabled={!!busy || !joinCode.trim()}>{busy === 'join' ? 'Joining…' : 'Join team'}</button>
              <button type="button" className="btn btn--quiet" onClick={() => { setJoining(false); setError(''); }}>Cancel</button>
            </form>
          )}

          {canSubmit && !submitting && (
            <>
              <button className="btn btn--primary" onClick={() => setSubmitting(true)}>Submit work</button>
              <button className="btn btn--quiet" disabled={!!busy} onClick={() => run('unpick', onUnpick, 'Could not unpick. Try again.')}>
                {busy === 'unpick' ? 'Unpicking…' : 'Unpick'}
              </button>
            </>
          )}

          {submission && challenge.my_submission_id && (
            <button className={`btn ${submission === 'rejected' ? 'btn--primary' : 'btn--secondary'}`} onClick={onOpenThread}>
              {submission === 'rejected' ? 'See feedback and revise' : 'View thread'}
            </button>
          )}
        </div>
      )}
    </div>
  );

  return preview ? panel : <Dialog labelledBy={titleId} morphId={morphs ? challenge.id : undefined} onClose={onClose}>{panel}</Dialog>;
}

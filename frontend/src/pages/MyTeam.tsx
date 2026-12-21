import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check } from '../components/icons';
import { Coins } from '../components/pixel';
import { getMyTeams, unpickChallenge } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { MyTeamEntry } from '../types';
import { apiError, plural } from '../lib/format';
import { Avatar, Empty, Loading, Notice, Status } from '../components/kit';

export default function MyTeam() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<MyTeamEntry[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const [leaveError, setLeaveError] = useState<{ teamId: string; message: string } | null>(null);

  const load = () => {
    setLoadError(false);
    getMyTeams().then(setEntries).catch(() => setLoadError(true));
  };

  useEffect(load, []);

  const copy = (teamId: string, code: string) => navigator.clipboard.writeText(code).then(() => {
    setCopiedId(teamId);
    setTimeout(() => setCopiedId(null), 1500);
  });

  const leave = async (entry: MyTeamEntry) => {
    setLeaveError(null);
    setLeavingId(entry.team.id);
    try {
      await unpickChallenge(entry.challenge.id);
      setEntries(prev => (prev ?? []).filter(e => e.team.id !== entry.team.id));
    } catch (e) {
      setLeaveError({ teamId: entry.team.id, message: apiError(e, 'Could not leave the team. Try again.') });
    } finally {
      setLeavingId(null);
    }
  };

  if (!entries) {
    return loadError
      ? <Empty title="Could not load your teams" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading your teams…" />;
  }

  if (entries.length === 0) {
    return (
      <Empty title="You’re not on a team yet" action={<Link className="btn btn--primary" to="/challenges">Browse challenges</Link>}>
        Pick a challenge, then create an invite code to bring others in. The points are split evenly.
      </Empty>
    );
  }

  return (
    <div className="stack">
      {entries.map(entry => {
        const { challenge, team, members } = entry;
        return (
          <section key={team.id} className="panel team">
            <div className="team__top">
              <div>
                <h2>{challenge.title}</h2>
                <div className="meta">
                  <Coins value={challenge.points} />
                  <span>{plural(members.length, 'member')}</span>
                  {challenge.status === 'closed' && <Status kind="closed" />}
                </div>
              </div>
              <div className="btn-row">
                {team.invite_code && (
                  <button className="btn btn--secondary btn--sm" onClick={() => copy(team.id, team.invite_code!)} aria-label={`Copy invite code ${team.invite_code}`}>
                    {copiedId === team.id ? <Check aria-hidden /> : <Copy aria-hidden />}
                    <span className="code">{team.invite_code}</span>{copiedId === team.id ? 'Copied' : 'Copy code'}
                  </button>
                )}
                <button className="btn btn--quiet btn--sm" onClick={() => leave(entry)} disabled={leavingId === team.id}>
                  {leavingId === team.id ? 'Leaving…' : 'Leave team'}
                </button>
              </div>
            </div>
            <ul className="people">
              {members.map(m => (
                <li key={m.id} className="person">
                  <Avatar name={m.name} me={m.id === user?.id} />
                  <span>{m.id === user?.id ? 'You' : m.name}{m.id === team.lead_id && <small> Lead</small>}</span>
                </li>
              ))}
            </ul>
            {leaveError?.teamId === team.id && <Notice>{leaveError.message}</Notice>}
          </section>
        );
      })}
    </div>
  );
}

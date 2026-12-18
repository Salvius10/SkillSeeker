import { useState, useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { Search } from 'lucide-react';
import { getChallenges, getMyPicks, getMySubmissions, pickChallenge, unpickChallenge, joinTeam, withMySubmissions } from '../api/client';
import type { Challenge } from '../types';
import { pointsFor } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import ChallengeCard, { needsAttention } from '../components/ChallengeCard';
import ChallengeModal from '../components/ChallengeModal';
import SubmissionThread from '../components/SubmissionThread';
import { Empty, Loading, Notice } from '../components/kit';

// Urgent first, then open, then closed
const order = (c: Challenge) => needsAttention(c) ? 0 : c.status === 'open' ? 1 : 2;

export default function Challenges() {
  const { user, isAdmin } = useAuth();
  const userId = user?.id ?? '';
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [minPoints, setMinPoints] = useState(0);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null); // a challenge id, like openId

  const load = async () => {
    setLoadError(false);
    try {
      const [all, mine, subs] = await Promise.all([getChallenges(), getMyPicks(), isAdmin ? getMySubmissions() : null]);
      setChallenges(subs ? withMySubmissions(all, subs) : all);
      setPicks(mine);
    } catch {
      setLoadError(true);
    }
  };

  useEffect(() => { load(); }, []);

  if (!challenges) {
    return loadError
      ? <Empty title="Could not load challenges" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading challenges…" />;
  }

  const term = search.trim().toLowerCase();
  const visible = challenges
    .filter(c => pointsFor(c.points, (c.approved_count ?? 0) + 1) >= minPoints)
    .filter(c => !term || `${c.title} ${c.description} ${c.category}`.toLowerCase().includes(term))
    .sort((a, b) => order(a) - order(b));

  const opened = challenges.find(c => c.id === openId);
  const thread = challenges.find(c => c.id === threadId);

  return (
    <>
      <div className="toolbar">
        <div className="search">
          <Search size={17} aria-hidden />
          <input className="input" type="search" aria-label="Search challenges" placeholder="Search challenges" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input" aria-label="Minimum points" value={minPoints} onChange={e => setMinPoints(Number(e.target.value))}>
          <option value={0}>Any points</option>
          {[100, 200, 300, 500].map(n => <option key={n} value={n}>{n} pts or more</option>)}
        </select>
      </div>

      {loadError && <div style={{ marginBottom: 20 }}><Notice>Could not refresh the list. Reload the page to see the latest.</Notice></div>}

      {visible.length > 0 ? (
        <div className="card-grid">
          {visible.map(c => <ChallengeCard key={c.id} challenge={c} currentUserId={userId} isOpen={c.id === openId} onOpen={() => setOpenId(c.id)} />)}
        </div>
      ) : challenges.length === 0 ? (
        <Empty title="No challenges yet">Check back soon.</Empty>
      ) : (
        <Empty
          title="No challenges match"
          action={<button className="btn btn--secondary" onClick={() => { setSearch(''); setMinPoints(0); }}>Clear search</button>}
        >
          Try another search term or points.
        </Empty>
      )}

      <AnimatePresence>
        {opened && (
          <ChallengeModal
            key={opened.id}
            morphs
            challenge={opened}
            currentUserId={userId}
            isPicked={picks.includes(opened.id)}
            onPick={async () => { await pickChallenge(opened.id); await load(); }}
            onUnpick={async () => { await unpickChallenge(opened.id); await load(); }}
            onJoinTeam={async code => {
              const pick = await joinTeam(code);
              await load();
              setOpenId(pick.challenge_id); // the code may belong to another challenge
            }}
            onSubmitted={() => { setOpenId(null); load(); }}
            onOpenThread={() => { setThreadId(opened.id); setOpenId(null); }}
            onClose={() => setOpenId(null)}
          />
        )}
      </AnimatePresence>

      {thread?.my_submission_id && <SubmissionThread challenge={thread} onClose={() => { setThreadId(null); load(); }} />}
    </>
  );
}

import { useState, useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { Search } from 'lucide-react';
import { getChallenges, getMyPicks, pickChallenge, unpickChallenge, joinTeam } from '../api/client';
import type { Challenge } from '../types';
import { pointsFor } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import ChallengeCard, { needsAttention } from '../components/ChallengeCard';
import ChallengeModal from '../components/ChallengeModal';
import SubmissionThread from '../components/SubmissionThread';
import { Empty, Loading, Notice, Tabs } from '../components/kit';

type Filter = 'all' | 'open' | 'review' | 'urgent';

const FILTERS: Record<Filter, { label: string; match: (c: Challenge) => boolean }> = {
  all:    { label: 'All',       match: () => true },
  open:   { label: 'Open',      match: c => c.status === 'open' },
  review: { label: 'In review', match: c => c.my_submission_status === 'pending' },
  // A closed challenge keeps its priority, but it's no longer urgent to anyone
  urgent: { label: 'Urgent',    match: c => c.priority === 'urgent' && c.status === 'open' },
};

const order = (c: Challenge) => needsAttention(c) ? 0 : c.status === 'open' ? 1 : 2;

export default function Challenges() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [minPoints, setMinPoints] = useState(0);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null); // a challenge id, like openId

  const load = async () => {
    setLoadError(false);
    try {
      const [all, mine] = await Promise.all([getChallenges(), getMyPicks()]);
      setChallenges(all);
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
    .filter(FILTERS[filter].match)
    .filter(c => pointsFor(c.points, (c.approved_count ?? 0) + 1) >= minPoints)
    .filter(c => !term || `${c.title} ${c.description} ${c.category}`.toLowerCase().includes(term))
    .sort((a, b) => order(a) - order(b));

  const opened = challenges.find(c => c.id === openId);
  const thread = challenges.find(c => c.id === threadId);

  return (
    <>
      <div className="toolbar">
        <Tabs
          label="Show"
          value={filter}
          onChange={setFilter}
          options={(Object.keys(FILTERS) as Filter[]).map(f => ({ value: f, label: FILTERS[f].label, count: challenges.filter(FILTERS[f].match).length }))}
        />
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
        <Empty title="No challenges yet">You’ll get a notification when the first one is published.</Empty>
      ) : (
        <Empty
          title="No challenges match"
          action={<button className="btn btn--secondary" onClick={() => { setSearch(''); setFilter('all'); setMinPoints(0); }}>Clear filters</button>}
        >
          Try another filter or search term.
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

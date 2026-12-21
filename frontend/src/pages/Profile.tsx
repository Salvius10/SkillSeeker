import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Flag, Star, Trophy, Zap, type Icon } from '../components/icons';
import { getProfile } from '../api/client';
import type { Badge, Submission } from '../types';
import { myShare, ordinal, shortDate } from '../lib/format';
import { Avatar, Bar, Empty, Loading, Status } from '../components/kit';
import { Coins } from '../components/pixel';

const BADGES: Record<string, { icon: Icon; label: string; how: string }> = {
  first_win:        { icon: Flag,   label: 'First Win',        how: 'Get your first submission approved' },
  five_wins:        { icon: Star,   label: 'High Achiever',    how: 'Get 5 submissions approved' },
  ten_wins:         { icon: Trophy, label: 'Expert',           how: 'Get 10 submissions approved' },
  urgent_responder: { icon: Zap,    label: 'Urgent Responder', how: 'Complete an urgent challenge' },
};

const TIERS = [
  { label: 'Bronze',   pts: 0 },
  { label: 'Silver',   pts: 250 },
  { label: 'Gold',     pts: 750 },
  { label: 'Platinum', pts: 2000 },
  { label: 'Elite',    pts: 5000 },
];

interface ProfileData {
  user: { id: string; name: string; team: string; points: number; created_at?: string };
  submissions: (Submission & { team_member_ids?: string[] | null })[]; // the latest 20
  badges: Badge[];
  rank: number;
  total_employees: number;
  team_rank: number;
  team_size: number;
  submission_stats: { total: number; approved: number; rejected: number; pending: number };
  points_by_category: { category: string; points: number }[];
}

export default function Profile() {
  const [data, setData] = useState<ProfileData | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = () => {
    setLoadError(false);
    getProfile().then(setData).catch(() => setLoadError(true));
  };

  useEffect(load, []);

  if (!data) {
    return loadError
      ? <Empty title="Could not load your profile" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading your profile…" />;
  }

  const { user, submissions, badges, rank, total_employees, team_rank, team_size, submission_stats: stats } = data;
  const tierIndex = TIERS.filter(t => user.points >= t.pts).length - 1;
  const tier = TIERS[Math.max(tierIndex, 0)];
  const next = TIERS[tierIndex + 1];
  const progress = next ? ((user.points - tier.pts) / (next.pts - tier.pts)) * 100 : 100;
  const categories = [...data.points_by_category].sort((a, b) => b.points - a.points);
  const earned = badges.filter(b => b.badge_type in BADGES).length;

  return (
    <div className="stack">
      <section className="panel">
        <div className="profile">
          <Avatar name={user.name} me size="lg" />
          <div>
            <h2>{user.name}</h2>
            {user.team && <p>{user.team}</p>}
          </div>
        </div>
        <dl className="figures figures--ruled">
          <div><dt>Points</dt><dd className="is-points"><Coins value={user.points} scale={2} /></dd></div>
          {rank > 0 && <div><dt>Overall</dt><dd>{ordinal(rank)}<small>of {total_employees}</small></dd></div>}
          {team_rank > 0 && <div><dt>In {user.team || 'your team'}</dt><dd>{ordinal(team_rank)}<small>of {team_size}</small></dd></div>}
          <div><dt>Approved</dt><dd>{stats.approved}<small>of {stats.total} submitted</small></dd></div>
        </dl>
        <div className="tier">
          <div className="tier__text">
            {tier.label}
            <span>{next ? <><Coins value={next.pts - user.points} /> to {next.label}</> : 'Highest tier'}</span>
          </div>
          <span className="bar__track" aria-hidden><span style={{ width: `${progress}%` }} /></span>
        </div>
      </section>

      <section className="panel">
        <div className="panel__head"><h2>Badges</h2><span>{earned} of {Object.keys(BADGES).length} earned</span></div>
        <ul className="panel__body badges">
          {Object.entries(BADGES).map(([type, { icon: Icon, label, how }]) => {
            const badge = badges.find(b => b.badge_type === type);
            return (
              <li key={type} className={`badge${badge ? '' : ' badge--locked'}`}>
                <span className="badge__icon"><Icon aria-hidden /></span>
                <div><b>{label}</b><small>{badge ? `Earned ${shortDate(badge.earned_at)}` : how}</small></div>
              </li>
            );
          })}
        </ul>
      </section>

      {submissions.length === 0 ? (
        <Empty title="No submissions yet" action={<Link className="btn btn--primary" to="/challenges">Browse challenges</Link>}>
          Your work shows up here once you submit to a challenge.
        </Empty>
      ) : (
        <div className={categories.length > 0 ? 'with-rail' : undefined}>
          <section className="panel">
            <div className="panel__head"><h2>Recent submissions</h2></div>
            <table className="table">
              <thead>
                <tr><th scope="col">Challenge</th><th scope="col" className="hide-sm">Submitted</th><th scope="col">Status</th><th scope="col" className="num">Points</th></tr>
              </thead>
              <tbody>
                {submissions.map(s => {
                  const points = s.status === 'approved' ? myShare(s) ?? s.challenge?.points : null;
                  return (
                    <tr key={s.id}>
                      <td className="strong">{s.challenge?.title ?? 'Deleted challenge'}</td>
                      <td className="hide-sm">{shortDate(s.created_at)}</td>
                      <td><Status kind={s.status} /></td>
                      <td className="num strong">{points ? <Coins value={points} sign="+" /> : ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          {categories.length > 0 && (
            <section className="panel">
              <div className="panel__head"><h2>Points by category</h2></div>
              <ul className="panel__body bars">
                {categories.map(c => <Bar key={c.category} label={c.category} value={c.points} max={categories[0].points} />)}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

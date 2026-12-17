import { useState, useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { getAnalytics } from '../../api/client';
import type { AnalyticsData } from '../../types';
import { plural, shortDate } from '../../lib/format';
import { Bar, Empty, Loading } from '../../components/kit';

const DAY = 86_400_000;

// Same numbering as getISOWeek in backend/src/routes/analytics.ts, so the keys line up
function weekKey(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const week = Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// The API leaves out weeks with no submissions; a chart needs them to show the gap
function lastWeeks(data: AnalyticsData['submissions_by_week'], n = 8) {
  const counts = new Map(data.map(w => [w.week, w.count]));
  const monday = new Date();
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(monday);
    start.setDate(start.getDate() - 7 * (n - 1 - i));
    return { start: shortDate(start.toISOString()), count: counts.get(weekKey(start)) ?? 0 };
  });
}

export default function Analytics() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = () => {
    setLoadError(false);
    getAnalytics().then(setData).catch(() => setLoadError(true));
  };

  useEffect(load, []);

  if (!data) {
    return loadError
      ? <Empty title="Could not load analytics" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading analytics…" />;
  }

  const decided = data.approved_count + data.rejected_count;
  const weeks = lastWeeks(data.submissions_by_week);
  const peak = Math.max(...weeks.map(w => w.count), 1);
  const maxTeam = Math.max(...data.team_stats.map(t => t.total_points), 0);
  const maxChallenge = Math.max(...data.top_challenges.map(c => c.count), 0);
  const categories = [...data.points_by_category].sort((a, b) => b.points - a.points);

  return (
    <div className="stack">
      <div className="panel">
        <dl className="figures figures--lead">
          <div>
            <dt>Waiting for review</dt>
            <dd>{data.pending_count}<small>{data.pending_count > 0 ? <Link className="link" to="/admin/review">Review submissions</Link> : 'Nothing to review'}</small></dd>
          </div>
          <div><dt>Taking part</dt><dd>{data.participation_rate}%<small>of employees have submitted at least once</small></dd></div>
          <div><dt>Approved</dt><dd>{decided > 0 ? `${data.approval_rate}%` : '0%'}<small>{data.approved_count} of {decided} reviewed</small></dd></div>
        </dl>
        <dl className="figures figures--ruled">
          <div><dt>Time to review</dt><dd>{data.avg_review_days}<small>{data.avg_review_days === 1 ? 'day' : 'days'} on average</small></dd></div>
          <div><dt>Submissions</dt><dd>{data.total_submissions.toLocaleString()}<small>in total</small></dd></div>
          <div><dt>Points awarded</dt><dd>{data.total_points_awarded.toLocaleString()}<small>in total</small></dd></div>
          <div><dt>Points on offer</dt><dd>{data.total_points_pool.toLocaleString()}<small>in {plural(data.open_challenges, 'open challenge')}</small></dd></div>
        </dl>
      </div>

      <section className="panel">
        <div className="panel__head"><h2>Submissions by week</h2></div>
        <div className="panel__body">
          <ol className="columns">
            {weeks.map(w => (
              <li key={w.start}>
                <b>{w.count}</b>
                <i aria-hidden style={{ '--v': w.count / peak } as CSSProperties} />
                <small>{w.start}</small>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {data.top_employees.length > 0 && (
        <section className="panel">
          <div className="panel__head"><h2>Most points</h2><Link className="link" to="/leaderboard">See the leaderboard</Link></div>
          <table className="table">
            <thead>
              <tr><th scope="col">Name</th><th scope="col" className="hide-sm">Team</th><th scope="col" className="num">Completed</th><th scope="col" className="num">Points</th></tr>
            </thead>
            <tbody>
              {data.top_employees.map((e, i) => (
                <tr key={i}><td className="strong">{e.name}</td><td className="hide-sm">{e.team}</td><td className="num">{e.completions}</td><td className="num strong">{e.points.toLocaleString()}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="split-2">
        {data.team_stats.length > 0 && (
          <section className="panel">
            <div className="panel__head"><h2>Points by team</h2></div>
            <ul className="panel__body bars">
              {data.team_stats.map(t => <Bar key={t.team} label={t.team} note={plural(t.member_count, 'person', 'people')} value={t.total_points} max={maxTeam} />)}
            </ul>
          </section>
        )}
        {categories.length > 0 && (
          <section className="panel">
            <div className="panel__head"><h2>Points by category</h2></div>
            <ul className="panel__body bars">
              {categories.map(c => <Bar key={c.category} label={c.category} value={c.points} max={categories[0].points} />)}
            </ul>
          </section>
        )}
        {data.top_challenges.length > 0 && (
          <section className="panel">
            <div className="panel__head"><h2>Approved submissions by challenge</h2></div>
            <ul className="panel__body bars">
              {data.top_challenges.map(c => <Bar key={c.id} label={c.title} value={c.count} max={maxChallenge} />)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

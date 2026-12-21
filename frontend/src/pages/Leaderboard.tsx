import { useState, useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { getLeaderboard } from '../api/client';
import type { LeaderboardEntry } from '../types';
import { useAuth } from '../context/AuthContext';
import { ordinal } from '../lib/format';
import { Avatar, Empty, Loading, Tabs } from '../components/kit';
import { Coins, CROWNS, Sprite } from '../components/pixel';

type Period = 'all' | 'month';

export default function Leaderboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<Period>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    setEntries(null);
    setLoadError(false);
    getLeaderboard(period)
      .then(data => { if (!stale) setEntries(data); })
      .catch(() => { if (!stale) setLoadError(true); });
    return () => { stale = true; };
  }, [period, attempt]);

  const when = period === 'month' ? ' this month' : '';
  const top = entries?.[0]?.points ?? 0;
  const myIndex = entries?.findIndex(e => e.user_id === user?.id) ?? -1;
  const me = entries?.[myIndex];
  const ahead = me && entries!.slice(0, myIndex).reverse().find(e => e.points > me.points);
  const joint = me && entries!.filter(e => e.rank === me.rank).length > 1;
  const offBoard = entries && !me && user?.role === 'employee'; // nobody with 0 points is listed

  return (
    <>
      {me && (
        <section className="standing">
          {me.rank <= 3 && <Sprite art={CROWNS[me.rank - 1]} scale={4} className="standing__crown" />}
          <div>
            <h2>You’re {joint && 'joint '}{ordinal(me.rank)}{when} with <Coins value={me.points} scale={2} /></h2>
            <p>{ahead ? `${(ahead.points - me.points).toLocaleString()} more to catch up with ${ahead.name}.` : 'Nobody has more.'}</p>
          </div>
          <Link to="/challenges" className="btn btn--light">Browse challenges</Link>
        </section>
      )}

      {offBoard && (
        <section className="standing">
          <div>
            <h2>{period === 'month' ? 'No points for you this month yet' : 'You’re not on the board yet'}</h2>
            <p>Get a submission approved to earn points and join.</p>
          </div>
          <Link to="/challenges" className="btn btn--light">Browse challenges</Link>
        </section>
      )}

      <div className="toolbar">
        <Tabs label="Period" value={period} onChange={setPeriod} options={[{ value: 'all', label: 'All time' }, { value: 'month', label: 'This month' }]} />
      </div>

      {loadError ? (
        <Empty title="Could not load the leaderboard" action={<button className="btn btn--primary" onClick={() => setAttempt(a => a + 1)}>Try again</button>}>Check your connection, then try again.</Empty>
      ) : !entries ? (
        <Loading label="Loading leaderboard…" />
      ) : entries.length === 0 ? (
        <Empty title={period === 'month' ? 'No points this month yet' : 'No points yet'}>Names appear here once a submission is approved.</Empty>
      ) : (
        <div className="panel">
          <table className="table board">
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Name</th>
                <th className="track hide-sm" aria-hidden />
                <th scope="col" className="num hide-sm">Completed</th>
                <th scope="col" className="num">Points</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => {
                const isMe = e.user_id === user?.id;
                return (
                  // The first rows come in one after another, like a high-score table
                  <tr key={e.user_id} className={`${isMe ? 'is-me ' : ''}${e.rank <= 3 ? 'is-top' : ''}`} style={{ '--i': Math.min(i, 12) } as CSSProperties}>
                    <td className="place"><span>{e.rank <= 3 && <Sprite art={CROWNS[e.rank - 1]} scale={2} />}{e.rank}</span></td>
                    <td>
                      <div className="who">
                        <Avatar name={e.name} me={isMe} />
                        <div><b>{e.name}{isMe && <> <span className="you-tag">You</span></>}</b><small>{e.team}</small></div>
                      </div>
                    </td>
                    <td className="track hide-sm" aria-hidden><span className="bar__track"><span style={{ width: `${top ? (e.points / top) * 100 : 0}%` }} /></span></td>
                    <td className="num hide-sm">{e.challenge_count}</td>
                    <td className="num strong"><Coins value={e.points} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

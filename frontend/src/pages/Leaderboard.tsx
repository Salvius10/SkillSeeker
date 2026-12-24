import { useState, useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { getLeaderboard } from '../api/client';
import type { LeaderboardEntry } from '../types';
import { useAuth } from '../context/AuthContext';
import { ordinal, plural } from '../lib/format';
import { Avatar, Empty, hue, Loading, Tabs } from '../components/kit';
import { Coins, CROWNS, EXPLORERS, Soil, SpinCoin, Sprite, WINNERS, YOUR_SHIRT } from '../components/pixel';

type Period = 'all' | 'month';

/** The nearest person above with more points: the one to catch. */
const nextAbove = (entries: LeaderboardEntry[], i: number) => entries.slice(0, i).reverse().find(e => e.points > entries[i].points);

/** The first three, as explorers on brick steps. The list runs 1, 2, 3; the CSS puts first place in the middle. */
function Podium({ entries, meId }: { entries: LeaderboardEntry[]; meId?: string }) {
  return (
    <div className="podium">
      <ol>
        {entries.map((e, i) => {
          const isMe = e.user_id === meId;
          const won = e.rank === 1;
          return (
            <li key={e.user_id} className={`podium__spot podium__spot--${i + 1}`}>
              <div className="podium__hero" aria-hidden>
                {won && <><span className="podium__coin"><SpinCoin /></span><span className="podium__coin"><SpinCoin /></span></>}
                <Sprite art={CROWNS[e.rank - 1]} scale={3} className="podium__crown" />
                <Sprite art={(won ? WINNERS : EXPLORERS)[isMe ? YOUR_SHIRT : hue(e.name)]} scale={5} className="podium__explorer" />
              </div>
              <div className="podium__step">
                <Soil />
                <span className={`podium__place podium__place--${e.rank}`}><span className="sr-only">Place </span>{e.rank}</span>
                <div className="podium__card">
                  <b>{e.name}{isMe && <> <span className="you-tag">You</span></>}</b>
                  <small>{e.team}</small>
                  <Coins value={e.points} />
                  <small>{plural(e.challenge_count, 'quest')}<span className="hide-sm"> completed</span></small>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="podium__floor"><Soil /></div>
    </div>
  );
}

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
  const myIndex = entries?.findIndex(e => e.user_id === user?.id) ?? -1;
  const me = entries?.[myIndex];
  const ahead = me && nextAbove(entries!, myIndex);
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

      <div className="toolbar">
        <Tabs label="Period" value={period} onChange={setPeriod} options={[{ value: 'all', label: 'All time' }, { value: 'month', label: 'This month' }]} />
        {/* Beside the tabs, not above them, so the podium stays in view */}
        {offBoard && (
          <p className="join">
            <span><b>{period === 'month' ? 'No points this month yet.' : 'You’re not on the board yet.'}</b> <span className="hide-sm">Get a submission approved to join.</span></span>
            <Link to="/challenges" className="btn btn--sm btn--light">Browse challenges</Link>
          </p>
        )}
      </div>

      {loadError ? (
        <Empty title="Could not load the leaderboard" action={<button className="btn btn--primary" onClick={() => setAttempt(a => a + 1)}>Try again</button>}>Check your connection, then try again.</Empty>
      ) : !entries ? (
        <Loading label="Loading leaderboard…" />
      ) : entries.length === 0 ? (
        <Empty title={period === 'month' ? 'No points this month yet' : 'No points yet'}>Names appear here once a submission is approved.</Empty>
      ) : (
        <>
        <Podium key={period} entries={entries.slice(0, 3)} meId={user?.id} />
        {entries.length > 3 && <div className="panel">
          <table className="table board">
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Name</th>
                <th scope="col" className="track hide-sm">Next to catch</th>
                <th scope="col" className="num hide-sm">Completed</th>
                <th scope="col" className="num">Points</th>
              </tr>
            </thead>
            <tbody>
              {entries.slice(3).map((e, i) => {
                const isMe = e.user_id === user?.id;
                const target = nextAbove(entries, i + 3);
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
                    <td className="track hide-sm">
                      {target && <>
                        <span className="bar__track" aria-hidden><span style={{ width: `${(e.points / target.points) * 100}%` }} /></span>
                        <small>{(target.points - e.points).toLocaleString()} more to catch {target.name}</small>
                      </>}
                    </td>
                    <td className="num hide-sm">{e.challenge_count}</td>
                    <td className="num strong"><Coins value={e.points} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>}
        </>
      )}
    </>
  );
}

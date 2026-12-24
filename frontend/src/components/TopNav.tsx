import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from './icons';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import { plural } from '../lib/format';
import { SpinCoin } from './pixel';

const PAGE_META: Record<string, { title: string; sub: string }> = {
  '/challenges':       { title: 'All Quests',        sub: 'Pick one, submit your work and earn points.' },
  '/my-challenges':    { title: 'My Quest',          sub: 'What you have picked and where each one stands.' },
  '/my-team':          { title: 'My Team',           sub: 'Who you are working with on each challenge.' },
  '/news':             { title: 'News Feed',         sub: 'New challenges and approved work from every team.' },
  '/leaderboard':      { title: 'Leaderboard',       sub: 'Points earned from approved submissions.' },
  '/profile':          { title: 'My Profile',        sub: 'Your points, badges and submissions.' },
  '/admin/challenges': { title: 'All Quests',        sub: 'Open one to edit, close or delete it.' },
  '/admin/create':     { title: 'Create Quest',      sub: 'Write a challenge or pick up a draft. Employees are notified when you publish.' },
  '/admin/review':     { title: 'Submission Review', sub: 'Approve work to award points, or ask for a revision.' },
};

/**
 * The coin counter counts up to its total when it has grown since you last saw it, and shows what was added.
 * The last count seen is kept in this browser under `storageKey`; it is saved once the count has finished.
 */
/** The count to start from: the last one seen when there is something to count up, else the total. */
function startCount(storageKey: string, points: number) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return points;
  const seen = Number(localStorage.getItem(storageKey) ?? NaN);
  return seen < points ? seen : points;
}

function useCoinCount(storageKey: string, points: number) {
  // Start from the last count seen, so the new total never flashes up before the count
  const [shown, setShown] = useState(() => startCount(storageKey, points));
  const [gain, setGain] = useState(0);

  useEffect(() => {
    const key = storageKey;
    const seen = Number(localStorage.getItem(key) ?? NaN);
    const done = () => { setShown(points); localStorage.setItem(key, String(points)); };
    // First visit, nothing new, or someone who asked for less movement: just show the total
    if (!(seen < points) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }

    setGain(points - seen);
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min((now - start) / 1400, 1);
      setShown(Math.round(seen + (points - seen) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else done();
    });
    const hide = setTimeout(() => setGain(0), 2200);
    return () => { cancelAnimationFrame(frame); clearTimeout(hide); };
  }, [storageKey, points]);

  return { shown, gain };
}

/** The spinning coin, which hops when clicked. */
function useHopCoin() {
  const [jumping, setJumping] = useState(false);
  return { coin: <SpinCoin scale={2} jumping={jumping} onLanded={() => setJumping(false)} />, hop: () => setJumping(true) };
}

/** Coin × a number, like the counter at the top of a game screen. A link when `to` is given. */
function CoinCounter({ storageKey, points, label, to }: { storageKey: string; points: number; label: string; to?: string }) {
  const { shown, gain } = useCoinCount(storageKey, points);
  const { coin, hop } = useHopCoin();
  const inside = (
    <>
      {coin}
      <span className="hud__x" aria-hidden>×</span>
      <b aria-hidden>{shown.toLocaleString()}</b>
      {gain > 0 && <span className="hud__gain" aria-hidden>+{gain.toLocaleString()}</span>}
    </>
  );
  return to
    ? <Link to={to} className="hud" aria-label={label} onClick={hop}>{inside}</Link>
    : <span className="hud" role="img" aria-label={label} onClick={hop}>{inside}</span>;
}

function SoloCoin() {
  const { coin, hop } = useHopCoin();
  return <span className="hud hud--solo" aria-hidden onClick={hop}>{coin}</span>;
}

interface Props { menuOpen: boolean; onMenu: () => void }

export default function TopNav({ menuOpen, onMenu }: Props) {
  const { user } = useAuth();
  const { questTotal } = useAppContext();
  const { pathname } = useLocation();
  const meta = PAGE_META[pathname] ?? { title: 'Ganit Quest', sub: '' };
  const isEmployee = user?.role === 'employee';

  useEffect(() => {
    document.title = meta.title === 'Ganit Quest' ? meta.title : `${meta.title} | Ganit Quest`;
  }, [meta.title]);

  return (
    <header className="topbar">
      <div className="wrap">
        <button className="icon-btn topbar__menu" aria-label="Menu" aria-expanded={menuOpen} aria-controls="sidebar" onClick={onMenu}>
          <Menu aria-hidden />
        </button>
        <div className="topbar__title">
          <h1>{meta.title}</h1>
          {meta.sub && <p>{meta.sub}</p>}
        </div>
        <div className="topbar__end">
          {/* Employees see their own points. Admins earn none: on All Quests they see the points of the quests
              listed there, elsewhere just the coin. A new key starts a fresh counter, so it never shows a stale number. */}
          {user && isEmployee ? (
            <CoinCounter
              key={`coins:${user.id}`} storageKey={`gq_coins:${user.id}`} points={user.points ?? 0} to="/profile"
              label={`${(user.points ?? 0).toLocaleString()} points. Open your profile`}
            />
          ) : user && questTotal ? (
            <CoinCounter
              key={`quests:${user.id}`} storageKey={`gq_quest_points:${user.id}`} points={questTotal.points}
              label={`${questTotal.points.toLocaleString()} points across ${plural(questTotal.count, 'quest')}`}
            />
          ) : (
            <SoloCoin />
          )}
        </div>
      </div>
    </header>
  );
}

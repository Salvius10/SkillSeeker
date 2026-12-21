import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from './icons';
import { useAuth } from '../context/AuthContext';
import { SpinCoin } from './pixel';

const PAGE_META: Record<string, { title: string; sub: string }> = {
  '/challenges':       { title: 'All Challenges',    sub: 'Pick one, submit your work and earn points.' },
  '/my-challenges':    { title: 'My Challenges',     sub: 'What you have picked and where each one stands.' },
  '/my-team':          { title: 'My Team',           sub: 'Who you are working with on each challenge.' },
  '/news':             { title: 'News Feed',         sub: 'New challenges and approved work from every team.' },
  '/leaderboard':      { title: 'Leaderboard',       sub: 'Points earned from approved submissions.' },
  '/profile':          { title: 'My Profile',        sub: 'Your points, badges and submissions.' },
  '/admin/challenges': { title: 'All Challenges',    sub: 'Open one to edit, close or delete it.' },
  '/admin/create':     { title: 'Create Challenge',  sub: 'Write a challenge or pick up a draft. Employees are notified when you publish.' },
  '/admin/review':     { title: 'Submission Review', sub: 'Approve work to award points, or ask for a revision.' },
};

/**
 * The coin counter counts up to your points when they have grown since you last saw them, and shows what you gained.
 * The last count seen is kept per person in this browser; it is saved once the count has finished.
 */
const coinKey = (userId: string) => `gq_coins:${userId}`;
/** The count to start from: the last one seen when there is something to count up, else the total. */
function startCount(userId: string | undefined, points: number) {
  if (!userId || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return points;
  const seen = Number(localStorage.getItem(coinKey(userId)) ?? NaN);
  return seen < points ? seen : points;
}

function useCoinCount(userId: string | undefined, points: number) {
  // Start from the last count seen, so the new total never flashes up before the count
  const [shown, setShown] = useState(() => startCount(userId, points));
  const [gain, setGain] = useState(0);

  useEffect(() => {
    if (!userId) return;
    const key = coinKey(userId);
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
  }, [userId, points]);

  return { shown, gain };
}

interface Props { menuOpen: boolean; onMenu: () => void }

export default function TopNav({ menuOpen, onMenu }: Props) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const meta = PAGE_META[pathname] ?? { title: 'Ganit Quest', sub: '' };
  const isEmployee = user?.role === 'employee';
  const { shown, gain } = useCoinCount(isEmployee ? user?.id : undefined, user?.points ?? 0);
  const [jumping, setJumping] = useState(false);

  useEffect(() => {
    document.title = meta.title === 'Ganit Quest' ? meta.title : `${meta.title} | Ganit Quest`;
  }, [meta.title]);

  const coin = <SpinCoin scale={2} jumping={jumping} onLanded={() => setJumping(false)} />;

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
          {/* Your coins, like the counter at the top of a game screen */}
          {isEmployee ? (
            <Link to="/profile" className="hud" aria-label={`${(user?.points ?? 0).toLocaleString()} points. Open your profile`} onClick={() => setJumping(true)}>
              {coin}
              <span className="hud__x" aria-hidden>×</span>
              <b aria-hidden>{shown.toLocaleString()}</b>
              {gain > 0 && <span className="hud__gain" aria-hidden>+{gain.toLocaleString()}</span>}
            </Link>
          ) : (
            // Admins earn no points: just the coin, which still hops when clicked
            <span className="hud hud--solo" aria-hidden onClick={() => setJumping(true)}>{coin}</span>
          )}
        </div>
      </div>
    </header>
  );
}

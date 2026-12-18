import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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

interface Props { menuOpen: boolean; onMenu: () => void }

export default function TopNav({ menuOpen, onMenu }: Props) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const meta = PAGE_META[pathname] ?? { title: 'Ganit Quest', sub: '' };

  useEffect(() => {
    document.title = meta.title === 'Ganit Quest' ? meta.title : `${meta.title} | Ganit Quest`;
  }, [meta.title]);

  return (
    <header className="topbar">
      <div className="wrap">
        <button className="icon-btn topbar__menu" aria-label="Menu" aria-expanded={menuOpen} aria-controls="sidebar" onClick={onMenu}>
          <Menu size={22} aria-hidden />
        </button>
        <div>
          <h1>{meta.title}</h1>
          {meta.sub && <p>{meta.sub}</p>}
        </div>
        <div className="topbar__end">
          {user?.role === 'employee' && (
            <Link to="/profile" className="topbar__points"><b>{user.points.toLocaleString()}</b> pts</Link>
          )}
        </div>
      </div>
    </header>
  );
}

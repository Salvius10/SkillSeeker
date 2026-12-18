import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGrid, Bookmark, Newspaper, Trophy, User, Plus, CheckSquare, LogOut, Users, type LucideIcon } from 'lucide-react';
import { useAuth, type View } from '../context/AuthContext';
import { Avatar, Tabs } from './kit';

// Pages both views have, so switching can stay on them
const SHARED = ['/leaderboard'];

interface Props {
  open: boolean; // phones only: the menu is always visible on wider screens
  pendingReviewCount: number;
  onNavigate: () => void;
}

export default function Sidebar({ open, pendingReviewCount, onNavigate }: Props) {
  const { user, isAdmin, view, setView, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const items: { to: string; icon: LucideIcon; label: string; count?: number }[] = user?.role === 'admin'
    ? [
        { to: '/admin/challenges', icon: LayoutGrid, label: 'All Challenges' },
        { to: '/admin/create', icon: Plus, label: 'Create Challenge' },
        { to: '/admin/review', icon: CheckSquare, label: 'Submission Review', count: pendingReviewCount },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
      ]
    : [
        { to: '/challenges', icon: LayoutGrid, label: 'All Challenges' },
        { to: '/my-challenges', icon: Bookmark, label: 'My Challenges' },
        { to: '/my-team', icon: Users, label: 'My Team' },
        { to: '/news', icon: Newspaper, label: 'News Feed' },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
        { to: '/profile', icon: User, label: 'My Profile' },
      ];

  const handleLogout = () => { logout(); navigate('/login', { replace: true }); };

  const switchView = (next: View) => {
    if (next === view) return;
    setView(next);
    if (!SHARED.includes(pathname)) navigate(next === 'admin' ? '/admin/challenges' : '/challenges');
    onNavigate();
  };

  return (
    <div id="sidebar" className={`sidebar${open ? ' is-open' : ''}`}>
      <div className="brand"><span className="brand__mark" aria-hidden><img src="/ganit-logo.jpg" alt="" /></span>Ganit Quest</div>

      {/* For testing: an admin can see and use the app as an employee would */}
      {isAdmin && (
        <div className="view-switch">
          <span aria-hidden>View as</span>
          <Tabs label="View as" value={view} onChange={switchView} options={[{ value: 'admin', label: 'Admin' }, { value: 'employee', label: 'Employee' }]} />
        </div>
      )}

      <nav className="nav" aria-label="Main">
        {items.map(({ to, icon: Icon, label, count = 0 }) => (
          <NavLink key={to} to={to} onClick={onNavigate}>
            <Icon size={18} aria-hidden />
            {label}
            {count > 0 && <span className="count">{count > 99 ? '99+' : count}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="whoami">
        <Avatar name={user?.name} />
        <div>
          <b>{user?.name}</b>
          <small>{user?.team || (isAdmin ? 'Admin' : 'Employee')}</small>
        </div>
        <button className="icon-btn" onClick={handleLogout} title="Sign out" aria-label="Sign out">
          <LogOut size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

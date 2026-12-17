import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutGrid, Bookmark, Newspaper, Trophy, User, Bell, Plus, CheckSquare, BarChart2, LogOut, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './kit';

interface Props {
  open: boolean; // phones only: the menu is always visible on wider screens
  unreadCount: number;
  pendingReviewCount: number;
  onNavigate: () => void;
}

export default function Sidebar({ open, unreadCount, pendingReviewCount, onNavigate }: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const items: { to: string; icon: LucideIcon; label: string; count?: number }[] = user?.role === 'admin'
    ? [
        { to: '/admin/challenges', icon: LayoutGrid, label: 'All Challenges' },
        { to: '/admin/create', icon: Plus, label: 'Create Challenge' },
        { to: '/admin/review', icon: CheckSquare, label: 'Submission Review', count: pendingReviewCount },
        { to: '/admin/analytics', icon: BarChart2, label: 'Analytics' },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
        { to: '/notifications', icon: Bell, label: 'Notifications', count: unreadCount },
      ]
    : [
        { to: '/challenges', icon: LayoutGrid, label: 'All Challenges' },
        { to: '/my-challenges', icon: Bookmark, label: 'My Challenges' },
        { to: '/my-team', icon: Users, label: 'My Team' },
        { to: '/news', icon: Newspaper, label: 'News Feed' },
        { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
        { to: '/profile', icon: User, label: 'My Profile' },
        { to: '/notifications', icon: Bell, label: 'Notifications', count: unreadCount },
      ];

  const handleLogout = () => { logout(); navigate('/login', { replace: true }); };

  return (
    <div id="sidebar" className={`sidebar${open ? ' is-open' : ''}`}>
      <div className="brand"><span className="brand__mark" aria-hidden>S</span>Skill Seeker</div>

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
          <small>{user?.team || (user?.role === 'admin' ? 'Admin' : 'Employee')}</small>
        </div>
        <button className="icon-btn" onClick={handleLogout} title="Sign out" aria-label="Sign out">
          <LogOut size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

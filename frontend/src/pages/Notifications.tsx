import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Bell, Bookmark, CheckCircle2, Inbox, MessageCircle, Megaphone, PartyPopper, RotateCcw, type LucideIcon } from 'lucide-react';
import { getNotifications, markNotificationRead, markAllRead, subscribeToNotifications } from '../api/client';
import type { Notification } from '../types';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { timeAgo } from '../lib/format';
import { Empty, Loading, Notice, Tabs } from '../components/kit';

type Filter = 'all' | 'submissions' | 'challenges' | 'reactions';

interface Kind { icon: LucideIcon; group?: Filter; to?: string; adminTo?: string }

const challenge: Kind = { icon: Bookmark, group: 'challenges', to: '/challenges', adminTo: '/admin/challenges' };
const toReview: Kind = { icon: Inbox, group: 'submissions', to: '/my-challenges', adminTo: '/admin/review' };

const KINDS: Record<string, Kind> = {
  submission_approved:   { icon: CheckCircle2,  group: 'submissions', to: '/my-challenges' },
  submission_rejected:   { icon: RotateCcw,     group: 'submissions', to: '/my-challenges' },
  team_points_awarded:   { icon: CheckCircle2,  group: 'submissions', to: '/profile' },
  thread_reply:          { icon: MessageCircle, group: 'submissions', to: '/my-challenges' },
  thread_reply_employee: { icon: MessageCircle, group: 'submissions', to: '/my-challenges', adminTo: '/admin/review' },
  new_submission:        toReview,
  resubmission:          toReview,
  new_challenge:         { ...challenge, icon: Megaphone },
  reaction_celebrate:    { icon: PartyPopper,   group: 'reactions', to: '/news' },
  reaction_comment:      { icon: MessageCircle, group: 'reactions', to: '/news' },
  badge_earned:          { icon: Award, to: '/profile' },
};

const kindOf = (type: string): Kind => KINDS[type] ?? (type.startsWith('challenge_') ? challenge : { icon: Bell });

// Messages arrive as "title · detail", some with a leading emoji that the icon already covers
function split(message: string) {
  const [title, ...rest] = message.replace(/^[\p{Extended_Pictographic}️‍\s]+/u, '').split('·');
  const detail = rest.join('·').trim();
  return { title: title.trim(), detail: detail.charAt(0).toUpperCase() + detail.slice(1) };
}

function groupByDay(items: Notification[]) {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const since = (days: number) => midnight - days * 86_400_000;
  const groups = [
    { label: 'Today', from: midnight },
    { label: 'Yesterday', from: since(1) },
    { label: 'Last 7 days', from: since(6) },
    { label: 'Older', from: -Infinity },
  ];
  return groups
    .map((g, i) => ({ label: g.label, items: items.filter(n => {
      const at = new Date(n.created_at).getTime();
      return at >= g.from && (i === 0 || at < groups[i - 1].from);
    }) }))
    .filter(g => g.items.length > 0);
}

export default function Notifications() {
  const { clearUnread, decrementUnread } = useAppContext();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [notifs, setNotifs] = useState<Notification[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = () => {
    setLoadError(false);
    getNotifications().then(setNotifs).catch(() => setLoadError(true));
  };

  useEffect(() => {
    load();
    if (!token) return;
    const es = subscribeToNotifications(token, incoming => setNotifs(prev => [incoming, ...(prev ?? [])]));
    return () => es.close();
  }, [token]);

  if (!notifs) {
    return loadError
      ? <Empty title="Could not load notifications" action={<button className="btn btn--primary" onClick={load}>Try again</button>}>Check your connection, then try again.</Empty>
      : <Loading label="Loading notifications…" />;
  }

  const markRead = async (n: Notification) => {
    setActionError('');
    try {
      await markNotificationRead(n.id);
      setNotifs(prev => (prev ?? []).map(x => x.id === n.id ? { ...x, read: true } : x));
      decrementUnread();
    } catch {
      setActionError('Could not mark that as read. Try again.');
    }
  };

  const markAll = async () => {
    setActionError('');
    try {
      await markAllRead();
      setNotifs(prev => (prev ?? []).map(n => ({ ...n, read: true })));
      clearUnread();
    } catch {
      setActionError('Could not mark them as read. Try again.');
    }
  };

  const follow = (n: Notification, to: string) => {
    if (!n.read) markRead(n);
    navigate(to);
  };

  const groups = groupByDay(notifs.filter(n => filter === 'all' || kindOf(n.type).group === filter));
  const unread = notifs.filter(n => !n.read).length;

  return (
    <>
      <div className="toolbar">
        <Tabs
          label="Show" value={filter} onChange={setFilter}
          options={[{ value: 'all', label: 'All' }, { value: 'submissions', label: 'Submissions' }, { value: 'challenges', label: 'Challenges' }, { value: 'reactions', label: 'Reactions' }]}
        />
        {unread > 0 && <button className="btn btn--secondary toolbar__end" onClick={markAll}>Mark all as read</button>}
      </div>

      {actionError && <div style={{ marginBottom: 20 }}><Notice>{actionError}</Notice></div>}

      {groups.length === 0 && (
        <Empty title={notifs.length ? 'None of these yet' : 'No notifications yet'}>
          {user?.role === 'admin' ? 'You’ll hear about picks, submissions and replies here.' : 'You’ll hear about reviews, replies and new challenges here.'}
        </Empty>
      )}

      <div className="stack" style={{ gap: 28 }}>
        {groups.map(g => (
          <section key={g.label}>
            <h2 className="section-title">{g.label}</h2>
            <ul className="panel rows">
              {g.items.map(n => {
                const kind = kindOf(n.type);
                const Icon = kind.icon;
                const to = user?.role === 'admin' ? kind.adminTo : kind.to;
                const { title, detail } = split(n.message);
                return (
                  <li key={n.id} className={`notif${n.read ? '' : ' notif--new'}`}>
                    <Icon size={20} aria-hidden />
                    <div>
                      {to ? <button className="row-title notif__title" onClick={() => follow(n, to)}>{title}</button> : <div className="notif__title">{title}</div>}
                      {detail && <div className="notif__detail">{detail}</div>}
                    </div>
                    <div className="notif__end">
                      {timeAgo(n.created_at)}
                      {!n.read && <button className="link" onClick={() => markRead(n)}>Mark as read</button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

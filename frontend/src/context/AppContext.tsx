import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { getSubmissions, subscribeToNotifications } from '../api/client';
import type { Notification } from '../types';

/** The points of every quest on the admin's All Quests list, shown in the top bar while that page is open. */
export interface QuestTotal { points: number; count: number }

interface AppCtx {
  pendingReviewCount: number;
  decrementPending: () => void;
  questTotal: QuestTotal | null;
  setQuestTotal: (total: QuestTotal | null) => void;
}

const Ctx = createContext<AppCtx>(null!);
export const useAppContext = () => useContext(Ctx);

/** The admin's count of work waiting for review, kept live as submissions arrive, and the All Quests total. */
export function AppProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [questTotal, setQuestTotal] = useState<QuestTotal | null>(null);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!token || !isAdmin) { setPendingReviewCount(0); return; }
    getSubmissions()
      .then((subs: { status: string }[]) => setPendingReviewCount(subs.filter(s => s.status === 'pending').length))
      .catch(() => {});
    const es = subscribeToNotifications(token, (notif: Notification) => {
      if (notif.type === 'new_submission' || notif.type === 'resubmission') setPendingReviewCount(c => c + 1);
    });
    return () => es.close();
  }, [token, isAdmin]);

  return (
    <Ctx.Provider value={{
      pendingReviewCount,
      decrementPending: () => setPendingReviewCount(c => Math.max(0, c - 1)),
      questTotal,
      setQuestTotal,
    }}>
      {children}
    </Ctx.Provider>
  );
}

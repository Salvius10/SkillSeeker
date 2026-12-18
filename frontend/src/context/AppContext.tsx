import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { getSubmissions, subscribeToNotifications } from '../api/client';
import type { Notification } from '../types';

interface AppCtx {
  pendingReviewCount: number;
  decrementPending: () => void;
}

const Ctx = createContext<AppCtx>(null!);
export const useAppContext = () => useContext(Ctx);

/** The admin's count of work waiting for review, kept live as submissions arrive. */
export function AppProvider({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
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
    }}>
      {children}
    </Ctx.Provider>
  );
}

import { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from 'react';
import type { User } from '../types';
import { supabase } from '../lib/supabase';
import { syncMe, getMe } from '../api/client';

export type View = 'admin' | 'employee';

// Kept for the tab, so a reload stays in the same view and a new tab starts as admin
const VIEW_KEY = 'ss_view';

interface AuthCtx {
  /** The signed-in user. An admin in employee view is given the employee role, so every screen follows. */
  user: User | null;
  /** The real role, whichever view is showing. */
  isAdmin: boolean;
  view: View;
  setView: (view: View) => void;
  token: string | null;
  loading: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setViewState] = useState<View>(() => sessionStorage.getItem(VIEW_KEY) === 'employee' ? 'employee' : 'admin');

  const setView = (next: View) => {
    setViewState(next);
    if (next === 'employee') sessionStorage.setItem(VIEW_KEY, next);
    else sessionStorage.removeItem(VIEW_KEY);
  };

  async function handleSession(accessToken: string) {
    setToken(accessToken);
    try {
      await syncMe(accessToken);
      const u = await getMe();
      setUser(u);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 10000);

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.access_token) {
        await handleSession(session.access_token);
      }
      clearTimeout(timeout);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.access_token) {
        await handleSession(session.access_token);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setToken(null);
        setView('admin');
      }
    });

    return () => { subscription.unsubscribe(); clearTimeout(timeout); };
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setToken(null);
    setView('admin');
  };

  const refreshUser = async () => {
    try { const u = await getMe(); setUser(u); } catch {}
  };

  const isAdmin = user?.role === 'admin';
  const shown = useMemo<User | null>(
    () => (user && isAdmin && view === 'employee' ? { ...user, role: 'employee' } : user),
    [user, isAdmin, view],
  );

  return (
    <Ctx.Provider value={{ user: shown, isAdmin, view: isAdmin ? view : 'employee', setView, token, loading, logout, refreshUser }}>
      {children}
    </Ctx.Provider>
  );
}

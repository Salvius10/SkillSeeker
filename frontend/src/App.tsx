import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { useAuth } from './context/AuthContext';
import { useAppContext } from './context/AppContext';
import Sidebar from './components/Sidebar';
import TopNav from './components/TopNav';
import { Loading } from './components/kit';
import { Ground, World } from './components/pixel';
import Login from './pages/Login';

const Challenges    = lazy(() => import('./pages/Challenges'));
const MyChallenges  = lazy(() => import('./pages/MyChallenges'));
const MyTeam        = lazy(() => import('./pages/MyTeam'));
const NewsFeed      = lazy(() => import('./pages/NewsFeed'));
const Leaderboard   = lazy(() => import('./pages/Leaderboard'));
const Profile       = lazy(() => import('./pages/Profile'));
const AllChallenges   = lazy(() => import('./pages/admin/AllChallenges'));
const CreateChallenge = lazy(() => import('./pages/admin/CreateChallenge'));
const SubmissionReview = lazy(() => import('./pages/admin/SubmissionReview'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading label="Loading…" />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Navigate to="/challenges" replace />;
  return <>{children}</>;
}

function DefaultRedirect() {
  const { user } = useAuth();
  return <Navigate to={user?.role === 'admin' ? '/admin/challenges' : '/challenges'} replace />;
}

function Layout() {
  const { pendingReviewCount } = useAppContext();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false); // phones only
  const contentRef = useRef<HTMLDivElement>(null);

  // The content pane scrolls, not the window, so a new page has to be sent back to the top by hand
  useEffect(() => { contentRef.current?.scrollTo(0, 0); }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="shell">
      <a className="skip-link" href="#content">Skip to content</a>
      <Sidebar open={menuOpen} pendingReviewCount={pendingReviewCount} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}
      {/* The sky stays put while the page scrolls over it; the ground is the end of every page */}
      <div className="stage">
        <World />
        <div className="app-content" ref={contentRef}>
          <TopNav menuOpen={menuOpen} onMenu={() => setMenuOpen(o => !o)} />
          <main className="wrap" id="content" tabIndex={-1}>
            <Suspense fallback={<Loading label="Loading…" />}>
              {/* Keyed by page, so each new page comes in from below */}
              <div key={pathname} className="page-in">
                <Outlet />
              </div>
            </Suspense>
          </main>
          <Ground />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  return (
    // Movement is switched off for anyone who asks their system for less of it
    <MotionConfig reducedMotion="user">
      <Routes>
        <Route
          path="/login"
          element={loading ? <Loading label="Loading…" /> : user ? <Navigate to="/" replace /> : <Login />}
        />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<DefaultRedirect />} />

          {/* Employee routes */}
          <Route path="/challenges" element={<Challenges />} />
          <Route path="/my-challenges" element={<MyChallenges />} />
          <Route path="/my-team" element={<MyTeam />} />
          <Route path="/news" element={<NewsFeed />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/profile" element={<Profile />} />

          {/* Admin routes */}
          <Route path="/admin/challenges" element={<RequireAdmin><AllChallenges /></RequireAdmin>} />
          <Route path="/admin/create" element={<RequireAdmin><CreateChallenge /></RequireAdmin>} />
          <Route path="/admin/review" element={<RequireAdmin><SubmissionReview /></RequireAdmin>} />

          {/* Catch-all */}
          <Route path="*" element={<DefaultRedirect />} />
        </Route>
      </Routes>
    </MotionConfig>
  );
}

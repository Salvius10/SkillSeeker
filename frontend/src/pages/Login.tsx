import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Send, Target, Trophy } from 'lucide-react';
import { Notice } from '../components/kit';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setError('');
    setBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'azure',
        options: {
          redirectTo: window.location.origin,
          scopes: 'email profile openid',
        },
      });
      if (oauthError) throw oauthError;
      // The page is about to redirect, so the button stays busy
    } catch (err: unknown) {
      setError((err as { message?: string })?.message ?? 'Sign-in failed. Try again.');
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <section className="login__brand">
        <div className="brand"><span className="brand__mark" aria-hidden><img src="/ganit-logo.jpg" alt="" /></span>Ganit Quest</div>
        <h1>Solve technical challenges and earn points</h1>
        <ol className="login__steps">
          <li>
            <span className="login__icon" aria-hidden><Target size={22} /></span>
            <b>Pick a challenge</b>
            <span>Choose one your admins posted. Take it on alone or with a team.</span>
          </li>
          <li>
            <span className="login__icon" aria-hidden><Send size={22} /></span>
            <b>Submit your work</b>
            <span>Share a GitHub link, slides, a folder or a write-up.</span>
          </li>
          <li>
            <span className="login__icon login__icon--points" aria-hidden><Trophy size={22} /></span>
            <b>Earn points</b>
            <span>Approved work earns points. Finish first to earn the most.</span>
          </li>
        </ol>
      </section>

      <section className="login__form">
        <div>
          <h2>Sign in</h2>
          <p>Use your Ganit Microsoft account.</p>
        </div>
        <button className="btn btn--secondary" onClick={signIn} disabled={busy}>
          <svg width="20" height="20" viewBox="0 0 21 21" aria-hidden>
            <rect x="1" y="1" width="9" height="9" fill="#f25022" />
            <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
            <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
          </svg>
          {busy ? 'Redirecting…' : 'Sign in with Microsoft'}
        </button>
        {error && <Notice>{error}</Notice>}
      </section>
    </main>
  );
}

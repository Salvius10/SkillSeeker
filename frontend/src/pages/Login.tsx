import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { SHARES } from '../lib/format';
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
        <div className="brand"><span className="brand__mark" aria-hidden>S</span>Skill Seeker</div>
        <h1>Solve technical challenges and earn points</h1>
        <div className="login__scoring">
          <p className="login__lead">Every challenge has a set number of points. The earlier your work is approved, the more you keep.</p>
          <ol className="login__places">
            {SHARES.map((share, i) => <li key={share}><b>{share * 100}%</b>{['1st', '2nd', '3rd', '4th on'][i]}</li>)}
          </ol>
        </div>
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

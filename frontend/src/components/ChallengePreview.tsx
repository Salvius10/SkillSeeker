import { useEffect, useRef } from 'react';
import { AlertTriangle, ArrowLeft, Plus } from 'lucide-react';
import type { Challenge } from '../types';
import ChallengeCard from './ChallengeCard';
import ChallengeModal from './ChallengeModal';

const C = {
  primary: '#1a00d9',
  bg: '#f5f6ff',
  surface: '#ffffff',
  border: '#dae2fd',
  text: '#131b2e',
  textSec: '#454556',
  textMuted: '#545567',
  sans: "'Hanken Grotesk', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

interface Props {
  challenge: Challenge;
  missing: string[]; // required fields still empty; publishing is blocked until this is empty
  error: string;
  publishing: boolean;
  onPublish: () => void;
  onClose: () => void;
}

const noop = async () => {};

// Renders the same card and detail panel employees get, so the preview can't drift from the real thing.
export default function ChallengePreview({ challenge, missing, error, publishing, onPublish, onClose }: Props) {
  const backRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { backRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const label: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.textSec, marginBottom: 10 };
  const blocked = missing.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-preview-title"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,0,100,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px', animation: 'backdropIn 0.2s ease' }}
    >
      <div style={{ width: '100%', maxWidth: 820, maxHeight: '100%', display: 'flex', flexDirection: 'column', background: C.bg, borderRadius: 20, overflow: 'hidden', boxShadow: '0 24px 80px rgba(26,0,217,0.18)', fontFamily: C.sans }}>
        <div style={{ padding: '18px 28px', background: C.surface, borderBottom: `1px solid ${C.border}` }}>
          <h2 id="challenge-preview-title" style={{ fontSize: 18, fontWeight: 800, color: C.text, letterSpacing: '-0.3px' }}>Preview</h2>
          <p style={{ fontSize: 13, color: C.textMuted, marginTop: 2 }}>This is what employees will see. Nothing has been posted yet, so the challenge&rsquo;s own buttons don&rsquo;t work here.</p>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '22px 28px 28px', display: 'flex', flexDirection: 'column', gap: 26 }}>
          <section>
            <div style={label}>On the challenges page</div>
            <ChallengeCard challenge={challenge} currentUserId="" />
          </section>
          <section>
            <div style={label}>When someone opens it</div>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <ChallengeModal
                preview
                challenge={challenge}
                currentUserId=""
                isPicked={false}
                hasSubmission={false}
                onPick={noop}
                onUnpick={noop}
                onJoinTeam={noop}
                onSubmitSuccess={noop}
                onViewSubmissionThread={noop}
                onClose={onClose}
                submitChallengeFn={noop}
              />
            </div>
          </section>
        </div>

        <div style={{ padding: '14px 28px', background: C.surface, borderTop: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {(error || blocked) && (
            <div role={error ? 'alert' : undefined} style={{ flex: '1 1 260px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: error ? '#d32f2f' : '#b45309' }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              {error || `Still needed before publishing: ${missing.join(', ')}`}
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, marginLeft: 'auto' }}>
            <button ref={backRef} onClick={onClose} style={{ display: 'flex', alignItems: 'center', gap: 7, background: C.surface, color: C.textSec, border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 18px', fontSize: 14, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>
              <ArrowLeft size={15} /> Back to editing
            </button>
            <button
              onClick={onPublish}
              disabled={publishing || blocked}
              style={{ display: 'flex', alignItems: 'center', gap: 7, background: C.primary, color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 14, fontWeight: 700, fontFamily: C.sans, cursor: publishing || blocked ? 'not-allowed' : 'pointer', boxShadow: '0 2px 10px rgba(26,0,217,0.25)', opacity: publishing || blocked ? 0.5 : 1 }}
            >
              <Plus size={16} /> {publishing ? 'Publishing…' : 'Publish Challenge'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

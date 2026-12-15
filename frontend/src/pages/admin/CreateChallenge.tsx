import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, AlertTriangle, Eye, Save } from 'lucide-react';
import { createChallenge, getChallenge, updateChallenge } from '../../api/client';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import type { Challenge } from '../../types';
import ChallengePreview from '../../components/ChallengePreview';

const C = {
  primary: '#1a00d9',
  orange: '#fe6e06',
  surface: '#ffffff',
  surfaceLow: '#f2f3ff',
  border: '#dae2fd',
  text: '#131b2e',
  textSec: '#454556',
  textMuted: '#545567',
  sans: "'Hanken Grotesk', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

const inp: React.CSSProperties = {
  height: 44,
  border: '1px solid #dae2fd',
  borderRadius: 10,
  padding: '0 14px',
  fontSize: 14,
  fontFamily: C.sans,
  outline: 'none',
  width: '100%',
  background: C.surface,
  color: C.text,
  transition: 'border-color 0.15s',
};

interface Form {
  title: string;
  description: string;
  acceptance_criteria: string;
  output_format: string;
  allowed_submission_types: string[];
  notes: string;
  category: string;
  points: string;
  due_date: string;
  priority: 'normal' | 'urgent';
}

const EMPTY: Form = { title: '', description: '', acceptance_criteria: '', output_format: '', allowed_submission_types: [], notes: '', category: '', points: '', due_date: '', priority: 'normal' };

const toForm = (c: Challenge): Form => ({
  title: c.title,
  description: c.description,
  acceptance_criteria: c.acceptance_criteria,
  output_format: c.output_format,
  allowed_submission_types: c.allowed_submission_types ?? [],
  notes: c.notes,
  category: c.category,
  points: c.points ? String(c.points) : '', // drafts store "no points yet" as 0
  due_date: c.due_date?.slice(0, 10) ?? '',
  priority: c.priority,
});

const toPreview = (f: Form): Challenge => ({
  ...f,
  id: 'preview',
  title: f.title.trim() || 'Untitled challenge',
  description: f.description.trim() || 'No description yet.',
  category: f.category.trim() || 'General',
  points: Number(f.points) || 0,
  due_date: f.due_date || null,
  status: 'open',
  created_by: '',
  created_at: '',
});

function missingFields(f: Form): string[] {
  const missing: string[] = [];
  if (!f.title.trim()) missing.push('title');
  if (!f.description.trim()) missing.push('description');
  if (!f.acceptance_criteria.trim()) missing.push('acceptance criteria');
  if (!f.output_format.trim()) missing.push('output format');
  if (!f.allowed_submission_types.length) missing.push('submission format');
  if (!f.points) missing.push('points');
  return missing;
}

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;

export default function CreateChallenge() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const draftId = searchParams.get('draft');

  const [form, setForm] = useState<Form>(EMPTY);
  const [savedForm, setSavedForm] = useState<Form | null>(null); // the form as last saved; same object as `form` until the next edit
  const [busy, setBusy] = useState<'draft' | 'open' | null>(null);
  const [error, setError] = useState('');
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const justCreated = useRef<string | null>(null); // draft first saved from this form, so it's already on screen

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm(f => ({ ...f, [key]: value }));

  useEffect(() => {
    if (draftId && draftId === justCreated.current) return;
    justCreated.current = null;
    setForm(EMPTY);
    setSavedForm(null);
    setError('');
    setLoadError('');
    setLoadingDraft(!!draftId);
    if (!draftId) return;

    let stale = false;
    getChallenge(draftId)
      .then(c => {
        if (stale) return;
        if (c.status !== 'draft') { setLoadError('This challenge has already been published. You can edit it from All Challenges.'); return; }
        const loaded = toForm(c);
        setForm(loaded);
        setSavedForm(loaded);
      })
      .catch(err => { if (!stale) setLoadError(errorMessage(err, 'Could not load this draft. Please refresh.')); })
      .finally(() => { if (!stale) setLoadingDraft(false); });
    return () => { stale = true; };
  }, [draftId]);

  const missing = missingFields(form);
  const isEmpty = JSON.stringify(form) === JSON.stringify(EMPTY);

  const save = async (status: 'draft' | 'open') => {
    if (status === 'open' && missing.length) {
      setError(`Still needed before publishing: ${missing.join(', ')}`);
      return;
    }
    setError('');
    setBusy(status);
    try {
      const body = { ...form, status };
      const saved: Challenge = draftId ? await updateChallenge(draftId, body) : await createChallenge(body);
      if (status === 'open') { navigate('/admin/challenges'); return; }
      setSavedForm(form);
      if (!draftId) {
        // Keep the id in the URL so the next save updates this draft, and a refresh reopens it
        justCreated.current = saved.id;
        setSearchParams({ draft: saved.id }, { replace: true });
      }
    } catch (err: unknown) {
      setError(errorMessage(err, status === 'draft' ? 'Could not save the draft. Try again.' : 'Could not publish the challenge. Try again.'));
    } finally {
      setBusy(null);
    }
  };

  const lbl: React.CSSProperties = { fontSize: 11.5, fontWeight: 700, color: C.textMuted, marginBottom: 6, display: 'block', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono };

  const secondaryBtn: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 7, background: C.surface, color: C.primary, border: '1px solid #dae2fd', borderRadius: 10, padding: '12px 18px', fontSize: 14, fontWeight: 700, fontFamily: C.sans };

  if (loadingDraft) return (
    <div style={{ textAlign: 'center', color: C.textMuted, padding: 60 }}>
      <div style={{ width: 36, height: 36, border: '3px solid #dae2fd', borderTop: `3px solid ${C.primary}`, borderRadius: '50%', animation: 'spin 0.7s linear infinite', margin: '0 auto 12px' }} />
      Loading draft…
    </div>
  );

  if (loadError) return (
    <div style={{ maxWidth: 740, margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14 }}>
      <div role="alert" style={{ width: '100%', fontSize: 13.5, color: '#d32f2f', background: '#fee7e0', border: '1px solid rgba(211,47,47,0.2)', borderRadius: 10, padding: '12px 16px' }}>{loadError}</div>
      <button onClick={() => navigate('/admin/challenges')} style={{ ...secondaryBtn, cursor: 'pointer' }}>Go to All Challenges</button>
    </div>
  );

  return (
    <div style={{ maxWidth: 740, margin: '0 auto', animation: 'fadeIn 0.4s cubic-bezier(0.16,1,0.3,1)' }}>
      <div style={{ background: C.surface, border: '1px solid #dae2fd', borderRadius: 16, overflow: 'hidden', boxShadow: '0 4px 12px rgba(26,0,217,0.06)' }}>
        {/* Header strip */}
        <div style={{ height: 4, background: 'linear-gradient(90deg, #0f0099, #1a00d9, #fe6e06)' }} />
        <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={lbl}>Challenge Title <span style={{ color: '#d32f2f' }}>*</span></label>
            <input style={inp} value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Reduce inference latency by 40%" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={lbl}>Description <span style={{ color: '#d32f2f' }}>*</span></label>
            <textarea
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="Describe the problem and any constraints…"
              style={{ minHeight: 100, border: '1px solid #dae2fd', borderRadius: 10, padding: '12px 14px', fontSize: 14, fontFamily: C.sans, lineHeight: 1.65, resize: 'vertical', outline: 'none', background: C.surface, color: C.text }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={lbl}>Acceptance Criteria <span style={{ color: '#d32f2f' }}>*</span></label>
            <textarea
              value={form.acceptance_criteria}
              onChange={e => set('acceptance_criteria', e.target.value)}
              placeholder="What does a successful submission look like? List the criteria…"
              style={{ minHeight: 100, border: '1px solid #dae2fd', borderRadius: 10, padding: '12px 14px', fontSize: 14, fontFamily: C.sans, lineHeight: 1.65, resize: 'vertical', outline: 'none', background: C.surface, color: C.text }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={lbl}>Output Format <span style={{ color: '#d32f2f' }}>*</span></label>
            <textarea
              value={form.output_format}
              onChange={e => set('output_format', e.target.value)}
              placeholder="How should the output be structured or submitted? e.g. GitHub repo, PDF report, live demo link…"
              style={{ minHeight: 80, border: '1px solid #dae2fd', borderRadius: 10, padding: '12px 14px', fontSize: 14, fontFamily: C.sans, lineHeight: 1.65, resize: 'vertical', outline: 'none', background: C.surface, color: C.text }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={lbl}>Submission Format <span style={{ color: '#d32f2f' }}>*</span></label>
            <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: -4 }}>Which formats can employees submit in? Select at least one — this replaces the free-choice picker at submission time.</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {SUBMISSION_FORMATS.map(f => {
                const selected = form.allowed_submission_types.includes(f.key);
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => set('allowed_submission_types', selected ? form.allowed_submission_types.filter(t => t !== f.key) : [...form.allowed_submission_types, f.key])}
                    style={{ padding: '8px 14px', borderRadius: 9, border: `2px solid ${selected ? C.primary : '#dae2fd'}`, background: selected ? '#eaedff' : C.surface, color: selected ? C.primary : C.textSec, fontSize: 13, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={lbl}>Notes <span style={{ color: C.textMuted, fontWeight: 400, textTransform: 'none', fontSize: 11 }}>(optional)</span></label>
            <textarea
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              placeholder="Any additional context, hints, or resources…"
              style={{ minHeight: 70, border: '1px solid #dae2fd', borderRadius: 10, padding: '12px 14px', fontSize: 14, fontFamily: C.sans, lineHeight: 1.65, resize: 'vertical', outline: 'none', background: C.surface, color: C.text }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={lbl}>Points Reward <span style={{ color: '#d32f2f' }}>*</span></label>
              <input style={inp} type="number" min={1} max={10000} value={form.points} onChange={e => set('points', e.target.value)} placeholder="e.g. 400" />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={lbl}>Category</label>
              <input style={inp} value={form.category} onChange={e => set('category', e.target.value)} placeholder="e.g. Coding, Research…" />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={lbl}>Due Date</label>
              <input style={inp} type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={lbl}>Priority</label>
              <select
                style={{ ...inp, cursor: 'pointer' }}
                value={form.priority}
                onChange={e => set('priority', e.target.value as 'normal' | 'urgent')}
              >
                <option value="normal">Normal</option>
                <option value="urgent">🔴 Urgent</option>
              </select>
            </div>
          </div>

          {form.priority === 'urgent' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff3e8', border: '1px solid rgba(254,110,6,0.25)', borderRadius: 10, padding: '10px 14px', fontSize: 13, color: '#b45309' }}>
              <AlertTriangle size={15} color='#fe6e06' />
              Urgent challenges appear prominently and send priority notifications.
            </div>
          )}

          {error && (
            <div style={{ fontSize: 13, color: '#d32f2f', background: '#fee7e0', border: '1px solid rgba(211,47,47,0.2)', borderRadius: 10, padding: '10px 14px', display: 'flex', gap: 8, alignItems: 'center' }}>
              <AlertTriangle size={14} color='#d32f2f' />
              {error}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, paddingTop: 4, flexWrap: 'wrap' }}>
            <span role="status" style={{ marginRight: 'auto', fontSize: 13, color: C.textMuted }}>
              {savedForm && (savedForm === form ? 'Draft saved. Only admins can see it.' : 'Unsaved changes')}
            </span>
            <button
              onClick={() => save('draft')}
              disabled={!!busy || isEmpty}
              style={{ ...secondaryBtn, cursor: busy || isEmpty ? 'not-allowed' : 'pointer', opacity: busy || isEmpty ? 0.5 : 1 }}
            >
              <Save size={16} />
              {busy === 'draft' ? 'Saving…' : 'Save Draft'}
            </button>
            <button onClick={() => { setError(''); setPreviewing(true); }} style={{ ...secondaryBtn, cursor: 'pointer' }}>
              <Eye size={16} />
              Preview
            </button>
            <button
              onClick={() => save('open')}
              disabled={!!busy}
              style={{ display: 'flex', alignItems: 'center', gap: 7, background: C.primary, color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px', fontSize: 14, fontWeight: 700, fontFamily: C.sans, cursor: busy ? 'not-allowed' : 'pointer', boxShadow: '0 2px 10px rgba(26,0,217,0.25)', opacity: busy ? 0.8 : 1 }}
            >
              <Plus size={16} />
              {busy === 'open' ? 'Publishing…' : 'Publish Challenge'}
            </button>
          </div>
        </div>
      </div>

      {previewing && (
        <ChallengePreview
          challenge={toPreview(form)}
          missing={missing}
          error={error}
          publishing={busy === 'open'}
          onPublish={() => save('open')}
          onClose={() => setPreviewing(false)}
        />
      )}
    </div>
  );
}

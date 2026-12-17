import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createChallenge, getChallenge, updateChallenge } from '../../api/client';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import { missingFields } from '../../lib/draft';
import { apiError } from '../../lib/format';
import type { Challenge } from '../../types';
import ChallengePreview from '../../components/ChallengePreview';
import { Choices, Empty, Loading, Notice } from '../../components/kit';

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
      .catch(err => { if (!stale) setLoadError(apiError(err, 'Could not load this draft. Please refresh.')); })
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
      setError(apiError(err, status === 'draft' ? 'Could not save the draft. Try again.' : 'Could not publish the challenge. Try again.'));
    } finally {
      setBusy(null);
    }
  };

  if (loadingDraft) return <Loading label="Loading draft…" />;
  if (loadError) return <Empty title="Could not open this draft" action={<Link className="btn btn--primary" to="/admin/challenges">Go to All Challenges</Link>}>{loadError}</Empty>;

  const bind = (key: Exclude<keyof Form, 'allowed_submission_types'>) => ({
    className: 'input',
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm(f => ({ ...f, [key]: e.target.value })),
  });
  const optional = <span> (optional)</span>;

  // Not a <form>: Enter in a field would publish, and publishing notifies everyone
  return (
    <div className="editor">
      <div className="panel form">
        <label className="field">
          <span className="field__label">Title</span>
          <input {...bind('title')} placeholder="Reduce inference latency by 40%" />
        </label>
        <label className="field">
          <span className="field__label">Description</span>
          <textarea {...bind('description')} rows={5} placeholder="The problem, and anything people need to work within" />
        </label>
        <label className="field">
          <span className="field__label">Acceptance criteria</span>
          <textarea {...bind('acceptance_criteria')} rows={5} placeholder="What a submission must do to be approved, one per line" />
        </label>
        <label className="field">
          <span className="field__label">Output format</span>
          <textarea {...bind('output_format')} rows={3} placeholder="What to hand in, such as a repo with a README" />
        </label>
        <label className="field">
          <span className="field__label">Notes{optional}</span>
          <textarea {...bind('notes')} rows={3} placeholder="Hints, links or background" />
        </label>
      </div>

      <div className="editor__side">
        <div className="panel form">
          <label className="field">
            <span className="field__label">Points</span>
            <input type="number" min={1} max={10000} {...bind('points')} />
            <span className="field__hint">The first approved submission gets the full amount, then 75%, 50% and 25%.</span>
          </label>
          <div className="field">
            <span className="field__label">Employees can submit as</span>
            <Choices
              label="Employees can submit as" options={SUBMISSION_FORMATS} selected={form.allowed_submission_types}
              onToggle={key => setForm(f => ({
                ...f,
                allowed_submission_types: f.allowed_submission_types.includes(key) ? f.allowed_submission_types.filter(t => t !== key) : [...f.allowed_submission_types, key],
              }))}
            />
          </div>
          <label className="field"><span className="field__label">Category{optional}</span><input {...bind('category')} placeholder="General" /></label>
          <label className="field"><span className="field__label">Due date{optional}</span><input type="date" {...bind('due_date')} /></label>
          <label className="field">
            <span className="field__label">Priority</span>
            <select {...bind('priority')}><option value="normal">Normal</option><option value="urgent">Urgent</option></select>
            {form.priority === 'urgent' && <span className="field__hint">Shown first on the challenges page, in solid blue.</span>}
          </label>
        </div>

        <div className="editor__actions">
          {error && <Notice>{error}</Notice>}
          <button className="btn btn--primary" disabled={!!busy} onClick={() => save('open')}>{busy === 'open' ? 'Publishing…' : 'Publish challenge'}</button>
          <button className="btn btn--secondary" disabled={!!busy || isEmpty} onClick={() => save('draft')}>{busy === 'draft' ? 'Saving…' : 'Save draft'}</button>
          <button className="btn btn--secondary" onClick={() => { setError(''); setPreviewing(true); }}>Preview</button>
          <p role="status">{savedForm && (savedForm === form ? 'Draft saved. Only admins can see it.' : 'Unsaved changes')}</p>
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

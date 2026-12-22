import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { createChallenge, getChallenge, getChallenges, updateChallenge } from '../../api/client';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import { missingFields } from '../../lib/draft';
import { apiError, pointChoices, URGENT_BONUS } from '../../lib/format';
import type { Challenge, SampleFile } from '../../types';
import ChallengePreview from '../../components/ChallengePreview';
import SampleInputs, { useSampleFiles } from '../../components/admin/SampleInputs';
import DraftList from '../../components/admin/DraftList';
import { Choices, Empty, Loading, Notice, Tabs } from '../../components/kit';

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
  sample_text: string;
}

const EMPTY: Form = { title: '', description: '', acceptance_criteria: '', output_format: '', allowed_submission_types: [], notes: '', category: '', points: '', due_date: '', priority: 'normal', sample_text: '' };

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
  sample_text: c.sample_text ?? '',
});

const toPreview = (f: Form, files: SampleFile[]): Challenge => ({
  ...f,
  sample_files: files,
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
  const samples = useSampleFiles();
  const [tab, setTab] = useState<'form' | 'drafts'>('form');
  const [drafts, setDrafts] = useState<Challenge[] | null>(null);
  const [draftsError, setDraftsError] = useState(false);

  // Drafts live here, not on All Quests
  const loadDrafts = () => {
    setDraftsError(false);
    getChallenges({ includeDrafts: true })
      .then((all: Challenge[]) => setDrafts(all.filter(c => c.status === 'draft')))
      .catch(() => setDraftsError(true));
  };
  useEffect(loadDrafts, []);

  useEffect(() => {
    if (draftId && draftId === justCreated.current) return;
    justCreated.current = null;
    setForm(EMPTY);
    setSavedForm(null);
    samples.reset([]);
    setError('');
    setLoadError('');
    setLoadingDraft(!!draftId);
    if (!draftId) return;

    let stale = false;
    getChallenge(draftId)
      .then(c => {
        if (stale) return;
        if (c.status !== 'draft') { setLoadError('This challenge has already been published. You can edit it from All Quests.'); return; }
        const loaded = toForm(c);
        setForm(loaded);
        setSavedForm(loaded);
        samples.reset(c.sample_files ?? []);
      })
      .catch(err => { if (!stale) setLoadError(apiError(err, 'Could not load this draft. Please refresh.')); })
      .finally(() => { if (!stale) setLoadingDraft(false); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId]);

  const missing = missingFields(form);
  const isEmpty = JSON.stringify(form) === JSON.stringify(EMPTY) && samples.count === 0;
  const unsaved = savedForm !== form || samples.dirty;

  const save = async (status: 'draft' | 'open') => {
    if (status === 'open' && missing.length) {
      setError(`Still needed before publishing: ${missing.join(', ')}`);
      return;
    }
    setError('');
    setBusy(status);
    try {
      // Saved as a draft first, with its sample files, so employees never see it half-uploaded
      const body = { ...form, status: 'draft' };
      let id = draftId;
      if (id) {
        await updateChallenge(id, body);
      } else {
        const created: Challenge = await createChallenge(body);
        id = created.id;
        // Keep the id in the URL so the next save updates this draft, and a refresh reopens it
        justCreated.current = id;
        setSearchParams({ draft: id }, { replace: true });
      }
      setSavedForm(form);
      await samples.sync(id);
      if (status === 'open') {
        await updateChallenge(id, { status: 'open' });
        navigate('/admin/challenges');
      }
    } catch (err: unknown) {
      setError(apiError(err, status === 'draft' ? 'Could not save the draft. Try again.' : 'Could not publish the challenge. Try again.'));
    } finally {
      setBusy(null);
      loadDrafts();
    }
  };

  const tabs = (
    <div className="toolbar">
      <Tabs
        label="Create quest" value={tab} onChange={setTab}
        options={[{ value: 'form', label: draftId ? 'Editing draft' : 'New challenge' }, { value: 'drafts', label: 'Drafts', count: drafts?.length }]}
      />
      {draftId && tab === 'form' && <Link className="btn btn--quiet" to="/admin/create">Start a new challenge</Link>}
    </div>
  );

  if (tab === 'drafts') {
    return (
      <>
        {tabs}
        <DraftList
          drafts={drafts} loadError={draftsError} openId={draftId} onRetry={loadDrafts}
          onContinue={() => setTab('form')}
          onDeleted={id => {
            setDrafts(d => d && d.filter(x => x.id !== id));
            if (id === draftId) navigate('/admin/create', { replace: true });
          }}
        />
      </>
    );
  }
  if (loadingDraft) return <>{tabs}<Loading label="Loading draft…" /></>;
  if (loadError) return <>{tabs}<Empty title="Could not open this draft" action={<Link className="btn btn--primary" to="/admin/create">Start a new challenge</Link>}>{loadError}</Empty></>;

  const bind = (key: Exclude<keyof Form, 'allowed_submission_types' | 'sample_text'>) => ({
    className: 'input',
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm(f => ({ ...f, [key]: e.target.value })),
  });
  const optional = <span> (optional)</span>;

  // Not a <form>: Enter in a field would publish, and publishing notifies everyone
  return (
    <>
      {tabs}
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
          <SampleInputs text={form.sample_text} onText={sample_text => setForm(f => ({ ...f, sample_text }))} samples={samples} />
        </div>

        <div className="editor__side">
          <div className="panel form">
            <label className="field">
              <span className="field__label">Points</span>
              <select {...bind('points')}>
                <option value="" disabled>Choose points</option>
                {pointChoices(form.points).map(n => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="field__hint">If several people take it on, you choose 100%, 75% or 50% for each when you approve.</span>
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
              {form.priority === 'urgent' && <span className="field__hint">Shown first on the challenges page, marked Urgent. Adds {URGENT_BONUS} points on top of the points above.</span>}
            </label>
          </div>

          <div className="editor__actions">
            {error && <Notice>{error}</Notice>}
            <button className="btn btn--primary" disabled={!!busy} onClick={() => save('open')}>{busy === 'open' ? 'Publishing…' : 'Publish challenge'}</button>
            <button className="btn btn--secondary" disabled={!!busy || isEmpty} onClick={() => save('draft')}>{busy === 'draft' ? 'Saving…' : 'Save draft'}</button>
            <button className="btn btn--secondary" onClick={() => { setError(''); setPreviewing(true); }}>Preview</button>
            <p role="status">{savedForm && (unsaved ? 'Unsaved changes' : 'Draft saved. Only admins can see it.')}</p>
          </div>
        </div>

        {previewing && (
          <ChallengePreview
            challenge={toPreview(form, samples.shown)}
            missing={missing}
            error={error}
            publishing={busy === 'open'}
            onPublish={() => save('open')}
            onClose={() => setPreviewing(false)}
          />
        )}
      </div>
    </>
  );
}

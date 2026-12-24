import { useState, type FormEvent } from 'react';
import { updateChallenge } from '../../api/client';
import type { Challenge } from '../../types';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';
import { apiError, MAX_DESCRIPTION, pointChoices, URGENT_BONUS } from '../../lib/format';
import { Choices, Notice } from '../kit';
import BigField from './BigField';
import SampleInputs, { useSampleFiles } from './SampleInputs';

const MAX_POINTS = 10000;

interface EditForm {
  title: string;
  description: string;
  acceptance_criteria: string;
  output_format: string;
  allowed_submission_types: string[];
  category: string;
  status: 'open' | 'closed';
  priority: 'normal' | 'urgent';
  due_date: string;
  points: string;
  sample_text: string;
}

export default function EditChallenge({ challenge: c, onSaved, onCancel }: { challenge: Challenge; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<EditForm>({
    title: c.title,
    description: c.description,
    acceptance_criteria: c.acceptance_criteria,
    output_format: c.output_format,
    allowed_submission_types: c.allowed_submission_types?.length ? c.allowed_submission_types : SUBMISSION_FORMATS.map(f => f.key),
    category: c.category ?? '',
    status: c.status === 'closed' ? 'closed' : 'open',
    priority: c.priority,
    due_date: c.due_date ? c.due_date.slice(0, 10) : '',
    points: String(c.points),
    sample_text: c.sample_text ?? '',
  });
  const samples = useSampleFiles(c.sample_files);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Plain text fields share a name with their form key
  const bind = (key: Exclude<keyof EditForm, 'allowed_submission_types' | 'sample_text'>) => ({
    className: 'input',
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm(f => ({ ...f, [key]: e.target.value })),
  });

  // The long fields, which open in a large window
  const bindText = (key: 'description' | 'acceptance_criteria' | 'output_format') => ({
    value: form[key],
    onChange: (value: string) => setForm(f => ({ ...f, [key]: value })),
  });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.acceptance_criteria.trim() || !form.output_format.trim()) {
      setError('Title, description, acceptance criteria and output format are required.');
      return;
    }
    if (!form.allowed_submission_types.length) {
      setError('Choose at least one submission format.');
      return;
    }
    const points = Number(form.points);
    if (!Number.isInteger(points) || points < 1 || points > MAX_POINTS) {
      setError(`Points must be a whole number from 1 to ${MAX_POINTS.toLocaleString()}.`);
      return;
    }
    setError('');
    setSaving(true);
    try {
      await updateChallenge(c.id, form);
    } catch (err) {
      setError(apiError(err, 'Could not save the changes. Try again.'));
      setSaving(false);
      return;
    }
    try {
      await samples.sync(c.id);
      onSaved();
    } catch (err) {
      setError(apiError(err, 'The changes are saved, but a sample file could not be updated. Save again to retry.'));
      setSaving(false);
    }
  };

  return (
    <form className="dialog__form" onSubmit={save} noValidate>
      <div className="dialog__body form">
        <label className="field"><span className="field__label">Title</span><input {...bind('title')} autoFocus /></label>
        {/* Left blank, the server files it under General, as Create Quest does */}
        <label className="field"><span className="field__label">Category <span>(optional)</span></span><input {...bind('category')} placeholder="General" /></label>
        <div className="form__row">
          <label className="field"><span className="field__label">Points</span><select {...bind('points')}>{pointChoices(form.points).map(n => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="field"><span className="field__label">Status</span><select {...bind('status')}><option value="open">Open</option><option value="closed">Closed</option></select></label>
          <label className="field"><span className="field__label">Priority</span><select {...bind('priority')}><option value="normal">Normal</option><option value="urgent">Urgent</option></select></label>
          <label className="field"><span className="field__label">Due date</span><input type="date" {...bind('due_date')} /></label>
        </div>
        {form.priority === 'urgent' && <p className="field__hint">Urgent adds {URGENT_BONUS} points on top of the points above.</p>}
        {Number(form.points) !== c.points && <p className="field__hint">New points apply to submissions approved from now on. Points already awarded don’t change.</p>}
        <BigField label="Description" {...bindText('description')} rows={5} max={MAX_DESCRIPTION} />
        <BigField label="Acceptance criteria" {...bindText('acceptance_criteria')} rows={4} />
        <BigField label="Output format" {...bindText('output_format')} rows={3} />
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
        <SampleInputs text={form.sample_text} onText={sample_text => setForm(f => ({ ...f, sample_text }))} samples={samples} />
      </div>
      <div className="dialog__foot">
        {error && <Notice>{error}</Notice>}
        <button className="btn btn--primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
        <button type="button" className="btn btn--quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

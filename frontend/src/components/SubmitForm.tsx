import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { SUBMISSION_FORMATS } from '../lib/submissionFormats';
import { apiError } from '../lib/format';
import { Choices, Notice } from './kit';

interface Props {
  title: string;
  submitLabel: string;
  allowedTypes?: string[] | null; // empty on challenges created before admins could choose formats
  initialType?: string | null;
  onSubmit: (content: string, type: string) => Promise<void>;
  onCancel: () => void;
}

// Used for the first submission and for a revision.
export default function SubmitForm({ title, submitLabel, allowedTypes, initialType, onSubmit, onCancel }: Props) {
  const formats = allowedTypes?.length ? SUBMISSION_FORMATS.filter(f => allowedTypes.includes(f.key)) : SUBMISSION_FORMATS;
  const [type, setType] = useState<string>(formats.find(f => f.key === initialType)?.key ?? formats[0]?.key ?? 'text');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  const fieldRef = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const isText = type === 'text';

  // The form sits at the end of a scrolling dialog: keep its buttons in view when it opens or grows
  useEffect(() => { formRef.current?.scrollIntoView({ block: 'nearest' }); }, [type, error]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = content.trim();
    const problem = !value
      ? (isText ? 'Describe your solution before submitting.' : 'Paste a link before submitting.')
      : !isText && !/^https?:\/\//i.test(value) ? 'The link needs to start with http:// or https://.' : '';
    setError(problem);
    if (problem) { fieldRef.current?.focus(); return; }
    setBusy(true);
    try { await onSubmit(value, type); }
    catch (err) { setError(apiError(err, 'Could not submit. Try again.')); }
    finally { setBusy(false); }
  };

  const field = {
    id, ref: fieldRef, className: 'input', value: content, autoFocus: true,
    'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined,
  };

  return (
    <form ref={formRef} className="box form" onSubmit={submit} noValidate>
      <h3>{title}</h3>
      {formats.length > 1 && (
        <div className="field">
          <span className="field__label">Format</span>
          <Choices label="Format" options={formats} selected={[type]} onToggle={key => { setType(key); setError(''); }} />
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor={id}>{isText ? 'Your solution' : formats.find(f => f.key === type)?.label}</label>
        {isText
          ? <textarea {...field} rows={5} onChange={e => setContent(e.target.value)} />
          : <input {...field} type="url" placeholder="https://" onChange={e => setContent(e.target.value)} />}
        {error && <div id={`${id}-error`}><Notice>{error}</Notice></div>}
      </div>
      <div className="btn-row">
        <button className="btn btn--primary" disabled={busy}>{busy ? 'Submitting…' : submitLabel}</button>
        <button type="button" className="btn btn--quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

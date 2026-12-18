import { useRef, useState, type DragEvent } from 'react';
import { FileText, Image, Upload, X } from 'lucide-react';
import { deleteSample, uploadSample } from '../../api/client';
import type { SampleFile } from '../../types';
import { fileProblem, fileSize, isImage, MAX_SAMPLE_FILES, SAMPLE_ACCEPT } from '../../lib/samples';

/**
 * Sample files while a challenge is being edited. Nothing reaches the server until `sync`,
 * which runs after the challenge itself is saved, so it always has an id to attach to.
 */
export function useSampleFiles(initial: SampleFile[] = []) {
  const [kept, setKept] = useState<SampleFile[]>(initial);
  const [removed, setRemoved] = useState<SampleFile[]>([]);
  const [pending, setPending] = useState<File[]>([]);
  const [problem, setProblem] = useState('');

  const add = (files: File[]) => {
    const room = MAX_SAMPLE_FILES - kept.length - pending.length;
    const problems = files.map(fileProblem).filter(Boolean);
    const ok = files.filter(f => !fileProblem(f));
    if (ok.length > room) problems.push(`A challenge can have up to ${MAX_SAMPLE_FILES} files.`);
    setProblem(problems.join(' '));
    setPending(p => [...p, ...ok.slice(0, Math.max(room, 0))]);
  };

  /** Uploads and removals since the last save. Progress is kept, so a retry picks up where it stopped. */
  const sync = async (challengeId: string) => {
    for (const file of removed) {
      setKept(await deleteSample(challengeId, file.id));
      setRemoved(r => r.filter(x => x.id !== file.id));
    }
    for (const file of pending) {
      setKept(await uploadSample(challengeId, file));
      setPending(p => p.filter(x => x !== file));
    }
  };

  return {
    kept, pending, problem, add, sync,
    dirty: removed.length > 0 || pending.length > 0,
    count: kept.length + pending.length,
    /** For the preview: what employees will see once this is saved. */
    shown: [...kept, ...pending.map((f, i) => ({ id: `pending-${i}`, name: f.name, type: f.type, size: f.size }))],
    reset: (files: SampleFile[]) => { setKept(files); setRemoved([]); setPending([]); setProblem(''); },
    removeKept: (file: SampleFile) => { setKept(k => k.filter(x => x.id !== file.id)); setRemoved(r => [...r, file]); },
    removePending: (file: File) => setPending(p => p.filter(x => x !== file)),
  };
}

type Samples = ReturnType<typeof useSampleFiles>;

/** Sample text plus images and documents, for the create form and the edit dialog. */
export default function SampleInputs({ text, onText, samples }: { text: string; onText: (text: string) => void; samples: Samples }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    samples.add([...e.dataTransfer.files]);
  };

  const rows = [
    ...samples.kept.map(f => ({ key: f.id, name: f.name, size: f.size, note: '', remove: () => samples.removeKept(f) })),
    ...samples.pending.map((f, i) => ({ key: `p${i}-${f.name}`, name: f.name, size: f.size, note: 'Uploads when you save', remove: () => samples.removePending(f) })),
  ];

  return (
    <div className="field">
      <span className="field__label" id="sample-label">Sample inputs<span> (optional)</span></span>
      <textarea
        className="input" rows={4} aria-labelledby="sample-label" value={text} onChange={e => onText(e.target.value)}
        placeholder="Paste a sample input, such as a record, a prompt or a log excerpt"
      />

      {rows.length > 0 && (
        <ul className="files">
          {rows.map(r => (
            <li key={r.key}>
              {isImage(r.name) ? <Image size={18} aria-hidden /> : <FileText size={18} aria-hidden />}
              <span className="files__text"><span className="files__name">{r.name}</span><small>{r.note || fileSize(r.size)}</small></span>
              <button type="button" className="icon-btn" onClick={r.remove} aria-label={`Remove ${r.name}`}><X size={16} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}

      {samples.count < MAX_SAMPLE_FILES && (
        <div
          className={`dropzone${over ? ' is-over' : ''}`}
          onDragOver={e => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <Upload size={18} aria-hidden />
          <span>Drop images or documents here, or</span>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => input.current?.click()}>Choose files</button>
          <input
            ref={input} type="file" multiple accept={SAMPLE_ACCEPT} hidden
            onChange={e => { samples.add([...(e.target.files ?? [])]); e.target.value = ''; }}
          />
        </div>
      )}
      <span className="field__hint">Images, PDF, Word, Excel, PowerPoint, CSV or text. Up to {MAX_SAMPLE_FILES} files, 10 MB each.</span>
      {samples.problem && <span className="field__error" role="alert">{samples.problem}</span>}
    </div>
  );
}

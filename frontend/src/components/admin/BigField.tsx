import { useEffect, useId, useRef, useState } from 'react';
import Dialog from '../Dialog';
import { Enlarge, X } from '../icons';

interface Props {
  label: string;
  optional?: boolean;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  /** The most characters the server accepts. */
  max?: number;
}

/**
 * A long text field. Clicking the box opens the same text in a large window, with the cursor where you clicked.
 * Both boxes edit one value, so closing the window any way at all keeps what was typed.
 * From the keyboard the small box still works as usual, and the Expand button opens the window.
 */
export default function BigField({ label, optional = false, value, onChange, rows, placeholder, max }: Props) {
  const id = useId();
  const small = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState<number | null>(null); // a number while the window is open

  const open = () => setCursor(small.current!.selectionStart);

  return (
    <div className="field">
      <div className="field__row">
        <label className="field__label" htmlFor={id}>{label}{optional && <span> (optional)</span>}</label>
        <button type="button" className="field__expand" onClick={open} aria-label={`Expand ${label.toLowerCase()}`}><Enlarge aria-hidden />Expand</button>
      </div>
      <textarea
        ref={small} id={id} className="input input--expands" rows={rows} placeholder={placeholder} value={value}
        onChange={e => onChange(e.target.value)}
        // Dragging to select text in the small box shouldn't open the window
        onClick={e => { if (e.currentTarget.selectionStart === e.currentTarget.selectionEnd) open(); }}
      />
      {cursor !== null && (
        <BigEditor label={label} value={value} onChange={onChange} placeholder={placeholder} max={max} cursor={cursor} onClose={() => setCursor(null)} />
      )}
    </div>
  );
}

function BigEditor({ label, value, onChange, placeholder, max, cursor, onClose }: Omit<Props, 'optional' | 'rows'> & { cursor: number; onClose: () => void }) {
  const titleId = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const over = max !== undefined && value.trim().length > max;

  // An effect, not autoFocus: it has to run after the dialog opens, which moves focus to its first button
  useEffect(() => {
    box.current!.focus();
    box.current!.setSelectionRange(cursor, cursor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog labelledBy={titleId} full onClose={onClose}>
      <div className="dialog__panel">
        <div className="dialog__head">
          <div><h2 id={titleId}>{label}</h2></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X aria-hidden /></button>
        </div>
        <textarea ref={box} className="input input--big" aria-labelledby={titleId} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
        <div className="dialog__foot">
          <button type="button" className="btn btn--primary" onClick={onClose}>Done</button>
          <span className={over ? 'field__error' : 'field__hint'} role={over ? 'alert' : undefined}>
            {value.length.toLocaleString()}{max !== undefined && ` of ${max.toLocaleString()}`} characters{over && '. Shorten it before saving.'}
          </span>
        </div>
      </div>
    </Dialog>
  );
}

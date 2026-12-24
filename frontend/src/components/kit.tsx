import { useState, type FormEvent, type ReactNode } from 'react';
import { Warning } from './icons';
import { apiError, initials } from '../lib/format';
import { CHEST, Coins, SpinCoin, Sprite } from './pixel';
import { TabIndicator } from './smoothui';

// Small pieces shared by every page. Their styles are in index.css.

/** Everyone keeps the same colour, worked out from their name, like a player colour. You are gold. */
export const hue = (name?: string | null) => [...(name ?? '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6;

export function Avatar({ name, me = false, size }: { name?: string | null; me?: boolean; size?: 'sm' | 'lg' }) {
  return <span aria-hidden className={`avatar avatar--c${hue(name)}${me ? ' avatar--me' : ''}${size ? ` avatar--${size}` : ''}`}>{initials(name)}</span>;
}

const STATUS = {
  draft:    { label: 'Draft',          tone: 'draft' },
  open:     { label: 'Open',           tone: 'blue' },
  urgent:   { label: 'Urgent',         tone: 'orange' },
  closed:   { label: 'Closed',         tone: 'grey' },
  picked:   { label: 'Picked by you',  tone: 'blue' },
  pending:  { label: 'In review',      tone: 'orange' },
  approved: { label: 'Approved',       tone: 'green' },
  rejected: { label: 'Needs revision', tone: 'red' },
} as const;

export type StatusKind = keyof typeof STATUS;

export function Status({ kind }: { kind: StatusKind }) {
  return <span className={`status status--${STATUS[kind].tone}`}>{STATUS[kind].label}</span>;
}

/** Marks an urgent challenge that is still open: beside its title, or in a row of tags. */
export const UrgentTag = () => <span className="urgent-tag">Urgent</span>;

/** A plain label in a row of tags, such as a challenge's category. */
export const Tag = ({ children }: { children: ReactNode }) => <span className="tag">{children}</span>;

/** A challenge's full points. Always the full amount, however many have finished: the admin settles the share on approval. `extra`: the urgent bonus, in small print under it. */
export function Points({ value, extra = 0 }: { value: number; extra?: number }) {
  return (
    <div className="points">
      <Coins className="points__value" value={value} scale={2} />
      {extra > 0 && <small className="points__extra">+{extra} extra<span className="sr-only"> points, because it is urgent</span></small>}
    </div>
  );
}

/** Points someone has earned, e.g. on an approved submission. */
export function Earned({ value }: { value: number }) {
  return <div className="points"><Coins className="points__value" value={value} sign="+" scale={2} /></div>;
}

type MetaItem = ReactNode;

/** Small facts in a row; empty ones are skipped. */
export function Meta({ items }: { items: MetaItem[] }) {
  return <div className="meta">{items.filter(Boolean).map((item, i) => <span key={i}>{item}</span>)}</div>;
}

/** One labelled line in a <dl className="facts">. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export function Loading({ label }: { label: string }) {
  return <div className="loading" role="status"><SpinCoin scale={2} />{label}</div>;
}

export function Notice({ tone = 'error', children }: { tone?: 'error' | 'warn'; children: ReactNode }) {
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Warning aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel empty">
      <Sprite art={CHEST} scale={4} className="empty__art" />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Tabs<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      <TabIndicator value={value} />
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.count !== undefined && <span className="tabs__count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Pick-one or pick-many buttons, e.g. submission formats. */
export function Choices({ label, options, selected, onToggle }: {
  label: string;
  options: readonly { key: string; label: string }[];
  selected: readonly string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.key} type="button" className="choice" aria-pressed={selected.includes(o.key)} onClick={() => onToggle(o.key)}>{o.label}</button>
      ))}
    </div>
  );
}

/** A row in a horizontal bar chart. One colour: the length carries the value. */
export function Bar({ label, note, value, max }: { label: string; note?: string; value: number; max: number }) {
  return (
    <li className="bar">
      <span className="bar__label" title={label}>{label}{note && <small>{note}</small>}</span>
      <span className="bar__track" aria-hidden><span style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} /></span>
      <span className="bar__value">{value.toLocaleString()}</span>
    </li>
  );
}

export function Message({ name, notes, text, own = false }: { name: string; notes: MetaItem[]; text: string; own?: boolean }) {
  return (
    <div className={`msg${own ? ' msg--own' : ''}`}>
      <Avatar name={name} me={own} />
      <div>
        <div className="msg__by"><b>{own ? 'You' : name}</b><Meta items={notes} /></div>
        <div className="msg__text">{text}</div>
      </div>
    </div>
  );
}

/** One-line reply box. Enter sends, Shift+Enter starts a new line. */
export function Composer({ label, placeholder, onSend }: { label: string; placeholder: string; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || sending) return;
    setError('');
    setSending(true);
    try { await onSend(text.trim()); setText(''); }
    catch (err) { setError(apiError(err, 'Could not send. Try again.')); }
    finally { setSending(false); }
  };

  return (
    <form className="composer" onSubmit={send}>
      {error && <Notice>{error}</Notice>}
      <textarea
        className="input" rows={1} aria-label={label} placeholder={placeholder} value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
      />
      <button className="btn btn--secondary" disabled={sending || !text.trim()}>{sending ? 'Sending…' : 'Send'}</button>
    </form>
  );
}

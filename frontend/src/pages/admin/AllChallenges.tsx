import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, AlertTriangle, Coins, Edit2, X, Check, Trash2, Users, Crown, ChevronDown } from 'lucide-react';
import { getChallenges, updateChallenge, deleteChallenge } from '../../api/client';
import type { Challenge } from '../../types';
import { SUBMISSION_FORMATS } from '../../lib/submissionFormats';

type Picker = NonNullable<Challenge['pickers']>[number];

function groupPickers(pickers: Picker[]): { team_id: string | null; members: Picker[] }[] {
  const groups: { team_id: string | null; members: Picker[] }[] = [];
  const indexByTeam: Record<string, number> = {};
  for (const p of pickers) {
    if (p.team_id) {
      if (indexByTeam[p.team_id] === undefined) {
        indexByTeam[p.team_id] = groups.length;
        groups.push({ team_id: p.team_id, members: [] });
      }
      groups[indexByTeam[p.team_id]].members.push(p);
    } else {
      groups.push({ team_id: null, members: [p] });
    }
  }
  return groups;
}

const C = {
  primary: '#1a00d9',
  orange: '#fe6e06',
  surface: '#ffffff',
  surfaceLow: '#f2f3ff',
  border: '#dae2fd',
  text: '#131b2e',
  textSec: '#454556',
  textMuted: '#545567',
  success: '#10b981',
  sans: "'Hanken Grotesk', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  urgent: { bg: '#fee7e0', fg: '#d32f2f' },
  open:   { bg: '#eaedff', fg: C.primary },
  closed: { bg: C.surfaceLow, fg: C.textMuted },
  draft:  { bg: '#fff3e8', fg: '#b45309' },
};

// "Urgent" only matters while a challenge is open; otherwise it would hide that it's closed or a draft.
const statusKeyOf = (c: Challenge) => (c.status === 'open' && c.priority === 'urgent' ? 'urgent' : c.status);

const GRID = 'minmax(0, 1fr) 90px 68px 76px 72px 72px 256px';
const MAX_POINTS = 10000;

const inp: React.CSSProperties = {
  height: 36,
  border: '1px solid #dae2fd',
  borderRadius: 8,
  padding: '0 10px',
  fontSize: 13,
  fontFamily: C.sans,
  outline: 'none',
  width: '100%',
  background: C.surface,
  color: C.text,
};
const sel: React.CSSProperties = { ...inp, cursor: 'pointer' };

interface EditForm {
  title: string;
  description: string;
  acceptance_criteria: string;
  output_format: string;
  allowed_submission_types: string[];
  status: 'open' | 'closed';
  priority: 'normal' | 'urgent';
  due_date: string;
  points: string;
}

const textarea: React.CSSProperties = {
  minHeight: 70,
  border: '1px solid #dae2fd',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  fontFamily: "'Hanken Grotesk', sans-serif",
  lineHeight: 1.6,
  resize: 'vertical',
  outline: 'none',
  background: '#ffffff',
  color: '#131b2e',
  width: '100%',
  boxSizing: 'border-box',
};

const card: React.CSSProperties = {
  background: C.surface,
  border: '1px solid #dae2fd',
  borderRadius: 14,
  boxShadow: '0 1px 2px rgba(0,0,0,0.06), 0 8px 24px rgba(26,0,217,0.07)',
};

export default function AllChallenges() {
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ title: '', description: '', acceptance_criteria: '', output_format: '', allowed_submission_types: [], status: 'open', priority: 'normal', due_date: '', points: '' });
  const [editError, setEditError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setLoadError('');
    getChallenges({ includeDrafts: true })
      .then(setChallenges)
      .catch(() => setLoadError('Failed to load challenges. Please refresh.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const startEdit = (c: Challenge) => {
    setEditId(c.id);
    setEditError('');
    setEditForm({
      title: c.title,
      description: c.description,
      acceptance_criteria: c.acceptance_criteria,
      output_format: c.output_format,
      allowed_submission_types: c.allowed_submission_types?.length ? c.allowed_submission_types : SUBMISSION_FORMATS.map(f => f.key),
      status: c.status === 'closed' ? 'closed' : 'open',
      priority: c.priority,
      due_date: c.due_date ? c.due_date.slice(0, 10) : '',
      points: String(c.points),
    });
  };
  const cancelEdit = () => setEditId(null);

  const saveEdit = async () => {
    if (!editId) return;
    if (!editForm.title.trim() || !editForm.description.trim() || !editForm.acceptance_criteria.trim() || !editForm.output_format.trim()) {
      setEditError('Title, description, acceptance criteria and output format are required');
      return;
    }
    if (!editForm.allowed_submission_types.length) {
      setEditError('Select at least one allowed submission format');
      return;
    }
    const pts = Number(editForm.points);
    if (!Number.isInteger(pts) || pts < 1 || pts > MAX_POINTS) {
      setEditError(`Points must be a whole number from 1 to ${MAX_POINTS.toLocaleString()}`);
      return;
    }
    setEditError('');
    setSaving(true);
    try {
      await updateChallenge(editId, editForm);
      setEditId(null);
      load();
    } catch (e: unknown) {
      setEditError((e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Error updating challenge. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async (id: string) => {
    setDeleting(true);
    setActionError('');
    try {
      await deleteChallenge(id);
      setConfirmDeleteId(null);
      load();
    } catch {
      setActionError('Failed to delete. Try again.');
    } finally {
      setDeleting(false);
    }
  };

  const setStatus = async (id: string, status: 'open' | 'closed') => {
    setActionError('');
    try {
      await updateChallenge(id, { status });
      load();
    } catch (e: unknown) {
      setActionError((e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? `Failed to ${status === 'closed' ? 'close' : 'reopen'} challenge. Try again.`);
    }
  };

  const published = challenges.filter(c => c.status !== 'draft');
  const totalPts = published.reduce((s, c) => s + c.points, 0);
  const open = published.filter(c => c.status === 'open').length;
  const urgent = published.filter(c => statusKeyOf(c) === 'urgent').length;

  if (loading) return (
    <div style={{ textAlign: 'center', color: C.textMuted, padding: 60 }}>
      <div style={{ width: 36, height: 36, border: `3px solid #dae2fd`, borderTop: `3px solid ${C.primary}`, borderRadius: '50%', animation: 'spin 0.7s linear infinite', margin: '0 auto 12px' }} />
    </div>
  );

  return (
    <div style={{ maxWidth: 1060, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16, animation: 'fadeIn 0.4s cubic-bezier(0.16,1,0.3,1)' }}>

      {/* Stat tiles — uniform 4-column grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        {[
          { label: 'Total Challenges', val: published.length, color: C.primary, icon: <LayoutGrid size={18} color={C.primary} /> },
          { label: 'Open', val: open, color: C.success, icon: <Check size={18} color={C.success} /> },
          { label: 'Urgent', val: urgent, color: C.orange, icon: <AlertTriangle size={18} color={C.orange} /> },
          { label: 'Points Pool', val: totalPts.toLocaleString(), color: '#413ff4', icon: <Coins size={18} color='#413ff4' /> },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `${s.color}12`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {s.icon}
            </div>
            <div>
              <div style={{ fontSize: 30, fontWeight: 900, color: s.color, fontFamily: C.mono, lineHeight: 1, letterSpacing: '-1px' }}>{s.val}</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, letterSpacing: '0.06em', textTransform: 'uppercase', fontFamily: C.mono, marginTop: 5 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div style={{ ...card, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: GRID, padding: '12px 20px', background: C.surfaceLow, borderBottom: '1px solid #dae2fd', fontSize: 11, fontWeight: 700, color: C.textMuted, letterSpacing: '0.06em', textTransform: 'uppercase', fontFamily: C.mono }}>
          <span>Challenge</span>
          <span style={{ textAlign: 'center' }}>Status</span>
          <span style={{ textAlign: 'center' }}>Entries</span>
          <span style={{ textAlign: 'center' }}>Team</span>
          <span style={{ textAlign: 'right' }}>Points</span>
          <span style={{ textAlign: 'right' }}>Due</span>
          <span style={{ textAlign: 'right' }}>Actions</span>
        </div>

        {challenges.map(c => {
          const statusKey = statusKeyOf(c);
          const isDraft = c.status === 'draft';
          const { bg, fg } = STATUS_STYLE[statusKey] ?? { bg: C.surfaceLow, fg: C.textMuted };
          const isEditing = editId === c.id;
          const isExpanded = expandedId === c.id;
          const pickCount = c.pick_count ?? 0;
          const openRow = () => isDraft ? navigate(`/admin/create?draft=${c.id}`) : setExpandedId(isExpanded ? null : c.id);

          return (
            <div key={c.id}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: GRID,
                padding: '14px 20px',
                borderBottom: (isEditing || isExpanded) ? 'none' : '1px solid #f2f3ff',
                alignItems: 'center',
                background: isEditing ? '#f8f9ff' : undefined,
                transition: 'background 0.15s',
              }}>
                <div
                  onClick={openRow}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openRow(); } }}
                  style={{ cursor: 'pointer', minWidth: 0, paddingRight: 12, overflowWrap: 'anywhere' }}
                >
                  <div style={{ fontWeight: 700, fontSize: 15, color: c.title ? C.text : C.textMuted, letterSpacing: '-0.2px' }}>{c.title || 'Untitled draft'}</div>
                  <div style={{ fontSize: 11.5, color: C.textMuted, marginTop: 3, fontFamily: C.mono }}>{c.category.toUpperCase()}</div>
                </div>
                <span style={{ textAlign: 'center' }}>
                  <span style={{ background: bg, color: fg, fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, fontFamily: C.mono, letterSpacing: '0.03em', display: 'inline-block' }}>
                    {statusKey.toUpperCase()}
                  </span>
                </span>
                <span style={{ textAlign: 'center', color: C.textSec, fontSize: 13, fontFamily: C.mono }}>{isDraft ? '—' : c.entry_count ?? 0}</span>
                <span style={{ textAlign: 'center' }}>
                  {isDraft ? <span style={{ color: C.textSec, fontSize: 13, fontFamily: C.mono }}>—</span> : (
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : c.id)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: isExpanded ? '#eaedff' : 'transparent', color: pickCount > 0 ? C.primary : C.textMuted, border: 'none', borderRadius: 8, padding: '4px 8px', fontSize: 12.5, fontWeight: 700, fontFamily: C.mono, cursor: 'pointer' }}
                  >
                    <Users size={12} /> {pickCount}
                    <ChevronDown size={12} style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
                  </button>
                  )}
                </span>
                <span style={{ textAlign: 'right', fontWeight: 800, color: C.orange, fontSize: 14, fontFamily: C.mono }}>{c.points || '—'}</span>
                <span style={{ textAlign: 'right', fontSize: 12, color: C.textMuted, fontFamily: C.mono }}>
                  {c.due_date ? new Date(c.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                </span>
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                  <button onClick={() => isDraft ? openRow() : isEditing ? cancelEdit() : startEdit(c)} style={{ display: 'flex', alignItems: 'center', gap: 4, background: isEditing ? C.surfaceLow : '#eaedff', color: isEditing ? C.textSec : C.primary, border: 'none', borderRadius: 8, padding: '5px 11px', fontSize: 12, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>
                    {isEditing ? <><X size={12} /> Cancel</> : <><Edit2 size={12} /> {isDraft ? 'Continue' : 'Edit'}</>}
                  </button>
                  {!isEditing && !isDraft && (
                    <button onClick={() => setStatus(c.id, c.status === 'open' ? 'closed' : 'open')} style={{ background: C.surfaceLow, color: C.textSec, border: 'none', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>{c.status === 'open' ? 'Close' : 'Reopen'}</button>
                  )}
                  {!isEditing && (
                    confirmDeleteId === c.id ? (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button onClick={() => confirmDelete(c.id)} disabled={deleting} style={{ background: '#d32f2f', color: '#fff', border: 'none', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>
                          {deleting ? '…' : 'Confirm'}
                        </button>
                        <button onClick={() => setConfirmDeleteId(null)} style={{ background: C.surfaceLow, color: C.textSec, border: 'none', borderRadius: 8, padding: '5px 8px', fontSize: 12, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>No</button>
                      </div>
                    ) : (
                      <button onClick={() => setConfirmDeleteId(c.id)} style={{ display: 'flex', alignItems: 'center', gap: 4, background: '#fee7e0', color: '#d32f2f', border: 'none', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>
                        <Trash2 size={12} /> Delete
                      </button>
                    )
                  )}
                </div>
              </div>

              {isExpanded && !isEditing && (
                <div style={{ padding: '14px 20px', borderBottom: '1px solid #f2f3ff', background: '#f8f9ff', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono }}>
                    Participants ({pickCount})
                  </div>
                  {pickCount === 0 ? (
                    <div style={{ fontSize: 13, color: C.textMuted }}>No one has picked this challenge yet.</div>
                  ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {groupPickers(c.pickers ?? []).map((g, i) => (
                      <div
                        key={g.team_id ?? `solo-${g.members[0].id}`}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                          background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12,
                          padding: '8px 12px',
                        }}
                      >
                        {g.team_id && (
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: C.primary, fontFamily: C.mono, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                            Team {i + 1} ·
                          </span>
                        )}
                        {g.members.map(m => (
                          <span key={m.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#eaedff', color: C.primary, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 20, fontFamily: C.sans }}>
                            {m.name} {m.is_lead && <Crown size={11} color={C.orange} />}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                  )}
                </div>
              )}

              {isEditing && (
                <div style={{ padding: '16px 20px', borderBottom: '1px solid #f2f3ff', background: '#f8f9ff', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px 115px 115px 150px', gap: 12, alignItems: 'end' }}>
                    {[
                      { label: 'Title', el: <input style={inp} value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} /> },
                      { label: 'Points', el: <input type="number" min={1} max={MAX_POINTS} style={inp} value={editForm.points} onChange={e => setEditForm(f => ({ ...f, points: e.target.value }))} /> },
                      { label: 'Status', el: <select style={sel} value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value as 'open' | 'closed' }))}><option value="open">Open</option><option value="closed">Closed</option></select> },
                      { label: 'Priority', el: <select style={sel} value={editForm.priority} onChange={e => setEditForm(f => ({ ...f, priority: e.target.value as 'normal' | 'urgent' }))}><option value="normal">Normal</option><option value="urgent">Urgent</option></select> },
                      { label: 'Due Date', el: <input type="date" style={inp} value={editForm.due_date} onChange={e => setEditForm(f => ({ ...f, due_date: e.target.value }))} /> },
                    ].map(({ label, el }) => (
                      <div key={label}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono, marginBottom: 4 }}>{label}</div>
                        {el}
                      </div>
                    ))}
                  </div>
                  {Number(editForm.points) !== c.points && (
                    <div style={{ fontSize: 12.5, color: C.textMuted, marginTop: -6 }}>New points apply to submissions approved from now on. Points already awarded don't change.</div>
                  )}

                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono, marginBottom: 4 }}>Description</div>
                    <textarea style={textarea} value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} />
                  </div>

                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono, marginBottom: 4 }}>Acceptance Criteria</div>
                    <textarea style={textarea} value={editForm.acceptance_criteria} onChange={e => setEditForm(f => ({ ...f, acceptance_criteria: e.target.value }))} />
                  </div>

                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono, marginBottom: 4 }}>Output Format</div>
                    <textarea style={{ ...textarea, minHeight: 50 }} value={editForm.output_format} onChange={e => setEditForm(f => ({ ...f, output_format: e.target.value }))} />
                  </div>

                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: C.textMuted, textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: C.mono, marginBottom: 6 }}>Submission Format</div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {SUBMISSION_FORMATS.map(f => {
                        const selected = editForm.allowed_submission_types.includes(f.key);
                        return (
                          <button
                            key={f.key}
                            type="button"
                            onClick={() => setEditForm(form => ({
                              ...form,
                              allowed_submission_types: selected
                                ? form.allowed_submission_types.filter(t => t !== f.key)
                                : [...form.allowed_submission_types, f.key],
                            }))}
                            style={{ padding: '7px 12px', borderRadius: 8, border: `2px solid ${selected ? C.primary : '#dae2fd'}`, background: selected ? '#eaedff' : C.surface, color: selected ? C.primary : C.textSec, fontSize: 12.5, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {editError && (
                    <div style={{ fontSize: 12.5, color: '#d32f2f', background: '#fee7e0', border: '1px solid rgba(211,47,47,0.2)', borderRadius: 8, padding: '8px 12px' }}>{editError}</div>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={saveEdit} disabled={saving} style={{ background: C.primary, color: '#fff', border: 'none', borderRadius: 9, padding: '8px 18px', fontSize: 13, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer', boxShadow: '0 2px 8px rgba(26,0,217,0.2)' }}>
                      {saving ? 'Saving…' : 'Save Changes'}
                    </button>
                    <button onClick={cancelEdit} style={{ background: C.surfaceLow, color: C.textSec, border: 'none', borderRadius: 9, padding: '8px 18px', fontSize: 13, fontWeight: 700, fontFamily: C.sans, cursor: 'pointer' }}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {loadError && <div style={{ textAlign: 'center', color: '#d32f2f', background: '#fee7e0', borderRadius: 8, padding: '12px 20px', margin: '12px 20px', fontSize: 13.5 }}>{loadError}</div>}
        {actionError && <div role="alert" style={{ textAlign: 'center', color: '#d32f2f', background: '#fee7e0', borderRadius: 8, padding: '12px 20px', margin: '12px 20px', fontSize: 13.5 }}>{actionError}</div>}
        {!loadError && challenges.length === 0 && <div style={{ textAlign: 'center', color: C.textMuted, padding: 40, fontSize: 14 }}>No challenges yet.</div>}
      </div>
    </div>
  );
}

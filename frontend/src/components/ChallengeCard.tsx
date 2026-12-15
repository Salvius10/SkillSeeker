import { useState } from 'react';
import { Clock, Code, FlaskConical, Sparkles } from 'lucide-react';
import type { Challenge } from '../types';

const C = {
  primary: '#1a00d9',
  orange: '#fe6e06',
  surface: '#ffffff',
  text: '#0e1523',
  textSec: '#3d4460',
  textMuted: '#8891a8',
  success: '#10b981',
  danger: '#d32f2f',
  coding: '#8b5cf6',
  research: '#06b6d4',
  sans: "'Hanken Grotesk', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

export const CARD_SHADOW = '0 0 0 1px rgba(26,0,217,0.06), 0 2px 6px rgba(26,0,217,0.04), 0 8px 24px rgba(26,0,217,0.04)';
const CARD_SHADOW_HOVER = '0 0 0 1px rgba(26,0,217,0.14), 0 4px 12px rgba(26,0,217,0.08), 0 20px 48px rgba(26,0,217,0.1)';

function catConfig(cat: string): { color: string; bg: string; icon: React.ReactNode } {
  const c = cat.toLowerCase();
  if (c.includes('cod') || c.includes('dev') || c.includes('eng')) return { color: C.coding, bg: 'rgba(139,92,246,0.09)', icon: <Code size={10} /> };
  if (c.includes('res') || c.includes('ux') || c.includes('design')) return { color: C.research, bg: 'rgba(6,182,212,0.09)', icon: <FlaskConical size={10} /> };
  return { color: C.primary, bg: 'rgba(26,0,217,0.07)', icon: <Sparkles size={10} /> };
}

const STATUS_TAG: Record<string, { bg: string; fg: string; label: string }> = {
  urgent:   { bg: 'rgba(211,47,47,0.08)',  fg: C.danger,   label: 'URGENT' },
  open:     { bg: 'rgba(26,0,217,0.07)',   fg: C.primary,  label: 'OPEN' },
  pending:  { bg: 'rgba(254,110,6,0.09)',  fg: C.orange,   label: 'IN REVIEW' },
  approved: { bg: 'rgba(16,185,129,0.09)', fg: C.success,  label: 'APPROVED' },
  rejected: { bg: 'rgba(211,47,47,0.08)', fg: C.danger,   label: 'REVISION' },
  closed:   { bg: 'rgba(100,100,120,0.07)', fg: '#767588', label: 'CLOSED' },
  taken:    { bg: 'rgba(254,110,6,0.09)',  fg: C.orange,   label: 'TAKEN' },
};

function tagKey(c: Challenge) {
  if (c.my_submission_status === 'pending') return 'pending';
  if (c.my_submission_status === 'approved') return 'approved';
  if (c.my_submission_status === 'rejected') return 'rejected';
  if (c.priority === 'urgent' && c.status === 'open') return 'urgent';
  if (c.status === 'open') return 'open';
  return 'closed';
}

function tierPoints(basePoints: number, approvedCount: number): number {
  const m = approvedCount === 0 ? 1 : approvedCount === 1 ? 0.75 : approvedCount === 2 ? 0.5 : 0.25;
  return Math.round(basePoints * m);
}

interface Props {
  challenge: Challenge;
  currentUserId: string;
  index?: number;
  onOpen?: () => void; // omitted in the admin preview, where the card is display-only
}

export default function ChallengeCard({ challenge: c, currentUserId, index = 0, onOpen }: Props) {
  const [isHovered, setIsHovered] = useState(false);
  const tag = STATUS_TAG[tagKey(c)] ?? STATUS_TAG.closed;
  const cat = catConfig(c.category);
  const approvedCount = c.approved_count ?? 0;
  const nextPts = tierPoints(c.points, approvedCount);

  return (
    <div
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={`${c.title} — ${c.points} points`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onOpen}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen?.(); } }}
      style={{
        background: C.surface,
        border: `1px solid ${isHovered ? 'rgba(26,0,217,0.18)' : 'rgba(26,0,217,0.07)'}`,
        borderRadius: 15,
        padding: '18px 22px',
        boxShadow: isHovered ? CARD_SHADOW_HOVER : CARD_SHADOW,
        display: 'flex', gap: 18,
        transition: 'border-color 0.18s, box-shadow 0.22s, transform 0.18s',
        animation: 'slideUp 0.35s cubic-bezier(0.16,1,0.3,1)',
        animationDelay: `${Math.min(index, 5) * 45}ms`,
        animationFillMode: 'both',
        cursor: onOpen ? 'pointer' : 'default',
        transform: isHovered ? 'translateY(-1px)' : 'translateY(0)',
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Tags */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 9, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: cat.bg, color: cat.color, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', padding: '3px 9px 3px 7px', borderRadius: 20, fontFamily: C.mono }}>
            {cat.icon} {c.category}
          </span>
          <span style={{ display: 'inline-block', background: tag.bg, color: tag.fg, fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', padding: '3px 8px', borderRadius: 20, fontFamily: C.mono }}>
            {tag.label}
          </span>
          {c.pickers && c.pickers.length > 0 && (
            <>
              <span style={{ fontSize: 10, color: C.textMuted, fontFamily: C.mono, alignSelf: 'center' }}>picked by</span>
              {c.pickers.map(p => {
                const isMe = p.id === currentUserId;
                return (
                  <span key={p.id} style={{
                    display: 'inline-flex', alignItems: 'center',
                    background: isMe ? C.primary : '#eaedff',
                    color: isMe ? '#fff' : C.primary,
                    fontSize: 10.5, fontWeight: 700,
                    padding: '2px 9px', borderRadius: 20,
                    fontFamily: C.sans,
                  }}>
                    {isMe ? 'You' : p.name}
                  </span>
                );
              })}
            </>
          )}
        </div>

        <h3 style={{ margin: '0 0 5px', fontSize: 17, fontWeight: 800, letterSpacing: '-0.45px', color: C.text, lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical' }}>{c.title}</h3>
        <p style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.55, color: C.textSec, fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{c.description}</p>

        <div style={{ display: 'flex', gap: 14, fontSize: 11.5, color: C.textMuted }}>
          {c.due_date && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Clock size={10} /> Due {new Date(c.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          )}
          <span style={{ fontFamily: C.mono }}>{approvedCount} completed</span>
          <span style={{ fontFamily: C.mono }}>{c.entry_count ?? 0} entries</span>
        </div>
      </div>

      {/* Right column */}
      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, minWidth: 88 }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 32, fontWeight: 900, color: C.orange, fontFamily: C.mono, letterSpacing: '-1px', lineHeight: 1 }}>{nextPts}</div>
          <div style={{ fontSize: 10, color: C.textMuted, fontFamily: C.mono, letterSpacing: '0.08em', marginTop: 3 }}>
            {approvedCount > 0 ? `PTS (${Math.round(nextPts / c.points * 100)}%)` : 'PTS'}
          </div>
        </div>
        <span style={{
          fontSize: 12, fontWeight: 700, fontFamily: C.sans, transition: 'all 0.15s',
          display: 'flex', alignItems: 'center', gap: 4,
          padding: isHovered ? '5px 12px' : '5px 0',
          background: isHovered ? C.primary : 'transparent',
          color: isHovered ? '#fff' : C.textMuted,
          borderRadius: 20,
          boxShadow: isHovered ? '0 2px 10px rgba(26,0,217,0.25)' : 'none',
        }}>
          {isHovered ? 'Open' : '···'}
        </span>
      </div>
    </div>
  );
}

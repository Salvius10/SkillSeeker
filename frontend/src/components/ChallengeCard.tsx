import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { Challenge } from '../types';
import { bonusFor, dueText, plural } from '../lib/format';
import ChallengeIcon from './ChallengeIcon';
import { Points, Status, Tag, UrgentTag, type StatusKind } from './kit';
import { AvatarGroup, morph, SPRING } from './smoothui';

const isMine = (c: Challenge, userId: string) => !!c.pickers?.some(p => p.id === userId);

// "Open" is the normal state, so a card only names a status that tells you something
function cardStatus(c: Challenge, userId: string): StatusKind | null {
  if (c.my_submission_status) return c.my_submission_status;
  if (c.status === 'closed') return 'closed';
  return isMine(c, userId) ? 'picked' : null;
}

/** Urgent, still open, and this person hasn't submitted yet. */
export const needsAttention = (c: Challenge) =>
  c.priority === 'urgent' && c.status === 'open' && !c.my_submission_status;

/** The urgent bonus this person can still earn on it, or 0. */
export const openBonus = (c: Challenge) =>
  c.status === 'open' && c.my_submission_status !== 'approved' ? bonusFor(c.priority) : 0;

/** The line under a challenge's title, on its card and in its dialog: category and Urgent as tags, then where it stands. */
export function ChallengeTags({ challenge: c, children }: { challenge: Challenge; children?: ReactNode }) {
  return (
    <div className="tags">
      {c.category && <Tag>{c.category}</Tag>}
      {needsAttention(c) && <UrgentTag />}
      {children}
    </div>
  );
}

interface Props {
  challenge: Challenge;
  currentUserId: string;
  isOpen?: boolean; // its dialog is showing, so the card has moved there
  onOpen?: () => void; // omitted in the admin preview, where the card is display-only
}

export default function ChallengeCard({ challenge: c, currentUserId, isOpen = false, onOpen }: Props) {
  const status = cardStatus(c, currentUserId);
  const pickers = c.pickers ?? [];
  const ids = onOpen ? morph(c.id) : undefined;
  const title = <motion.span layoutId={ids?.title} layout={ids && 'position'} transition={SPRING}>{c.title}</motion.span>;

  return (
    <article className={`ccard${onOpen ? ' ccard--link' : ''}${isOpen ? ' is-open' : ''}`}>
      <motion.span className="ccard__card" layoutId={ids?.card} style={{ borderRadius: 0 }} transition={SPRING} />
      {/* Title and points on the first line, the tags under the title */}
      <div className="ccard__head">
        <ChallengeIcon challenge={c} layoutId={ids?.icon} />
        {/* The button's hit area covers the whole card, see .ccard h3 button::after */}
        <h3>{onOpen ? <button type="button" aria-haspopup="dialog" onClick={onOpen}>{title}</button> : title}</h3>
        <Points value={c.points} extra={openBonus(c)} />
        <ChallengeTags challenge={c}>{status && <Status kind={status} />}</ChallengeTags>
      </div>
      <p className="clamp-2">{c.description}</p>
      <div className="ccard__foot">
        {pickers.length > 0
          ? <><AvatarGroup people={pickers} meId={currentUserId} /><span className="ccard__count">{plural(pickers.length, 'person', 'people')} on it</span></>
          : c.status === 'open' && <span>Nobody on it yet</span>}
        <span className="ccard__due">{dueText(c.due_date)}</span>
      </div>
    </article>
  );
}

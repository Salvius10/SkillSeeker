import { motion } from 'motion/react';
import type { Challenge } from '../types';
import { dueText, plural } from '../lib/format';
import ChallengeIcon from './ChallengeIcon';
import { NextPoints, Status, UrgentTag, type StatusKind } from './kit';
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
  const urgent = needsAttention(c) && <UrgentTag />;

  return (
    <article className={`ccard${onOpen ? ' ccard--link' : ''}${isOpen ? ' is-open' : ''}`}>
      <motion.span className="ccard__card" layoutId={ids?.card} style={{ borderRadius: 6 }} transition={SPRING} />
      <div className="ccard__top">
        <ChallengeIcon challenge={c} layoutId={ids?.icon} />
        <div className="ccard__tags">
          <span>{c.category}</span>
          {status && <Status kind={status} />}
        </div>
        {status !== 'approved' && <NextPoints base={c.points} approved={c.approved_count ?? 0} />}
      </div>
      {/* The button's hit area covers the whole card, see .ccard h3 button::after */}
      <h3>
        {onOpen ? <button type="button" aria-haspopup="dialog" onClick={onOpen}>{title}{urgent}</button> : <>{title}{urgent}</>}
      </h3>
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

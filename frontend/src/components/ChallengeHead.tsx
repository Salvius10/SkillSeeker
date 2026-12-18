import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { Challenge } from '../types';
import ChallengeIcon from './ChallengeIcon';
import { UrgentTag } from './kit';
import { morph, SPRING } from './smoothui';

interface Props {
  challenge: Challenge;
  titleId: string;
  morphs: boolean; // the icon and title travel here from the list
  urgent?: boolean;
  closeDisabled?: boolean;
  onClose: () => void;
  children: ReactNode; // the line under the title
}

/** Top of a challenge dialog, for admins and employees alike. */
export default function ChallengeHead({ challenge: c, titleId, morphs, urgent = false, closeDisabled, onClose, children }: Props) {
  const ids = morphs ? morph(c.id) : undefined;
  return (
    <header className="dialog__head">
      <ChallengeIcon challenge={c} layoutId={ids?.icon} />
      <div>
        <motion.h2 id={titleId} layoutId={ids?.title} layout={ids && 'position'} transition={SPRING}>{c.title || 'Untitled draft'}{urgent && <UrgentTag />}</motion.h2>
        <div className="meta">{children}</div>
      </div>
      <button className="icon-btn" onClick={onClose} disabled={closeDisabled} aria-label="Close"><X size={20} aria-hidden /></button>
    </header>
  );
}

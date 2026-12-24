import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { motion, useIsPresent } from 'motion/react';
import { morph, SPRING } from './smoothui';

interface Props {
  labelledBy: string;
  wide?: boolean;
  /** As big as the window allows, for writing long text. */
  full?: boolean;
  /** Grow out of the list item with this id, and shrink back into it. Needs an AnimatePresence around the dialog. */
  morphId?: string;
  onClose: () => void;
  children: ReactNode;
}

// Native <dialog>: the browser keeps focus inside, blocks the page behind it,
// and returns focus to whatever opened it.
export default function Dialog({ labelledBy, wide = false, full = false, morphId, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const isPresent = useIsPresent();

  // Layout effect: the browser can only return focus if this closes while still in the page
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? ' dialog--wide' : ''}${full ? ' dialog--full' : ''}${morphId ? ' dialog--morph' : ''}${isPresent ? '' : ' is-closing'}`}
      aria-labelledby={labelledBy}
      // Only its own events: React also passes up those of a dialog or file picker opened inside this one
      onCancel={e => { if (e.target !== e.currentTarget) return; e.preventDefault(); onClose(); }}
      // StrictMode reopens the dialog straight after closing it; only react if it stayed closed
      onClose={e => { if (e.target === e.currentTarget && !ref.current?.open) onClose(); }}
      // mousedown, not click: dragging a text selection out of the dialog shouldn't close it
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      {morphId ? (
        // Corners and shadow are inline: Motion corrects those as it scales the card
        <motion.div className="dialog__card" layoutId={morph(morphId).card} style={{ borderRadius: 0, boxShadow: '8px 8px 0px #181425' }} exit={{ opacity: 0, transition: { delay: 0.13, duration: 0.1 } }} transition={SPRING}>
          {/* Position only, so the text keeps its size while the card around it grows */}
          <motion.div layout="position" transition={SPRING}>{children}</motion.div>
        </motion.div>
      ) : children}
    </dialog>
  );
}

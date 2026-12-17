// Adapted from SmoothUI (https://smoothui.dev): job-listing-component, animated-tabs, fluid-hover-highlight,
// animated-avatar-group and morph-toggle, in our own colours. MIT License, Copyright (c) 2024 Eduardo Calvo.
import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Avatar } from './kit';

export const SPRING = { type: 'spring', bounce: 0.1, duration: 0.35 } as const;

/** Names shared by a list item and the dialog it grows into. Matching names are what makes one turn into the other. */
export const morph = (id: string) => ({ card: `card-${id}`, icon: `icon-${id}`, title: `title-${id}` });

/** A list whose highlight glides from row to row under the mouse. */
export function HoverList({ className = '', children }: { className?: string; children: ReactNode }) {
  const [row, setRow] = useState<{ y: number; height: number } | null>(null);

  const follow = (e: PointerEvent) => {
    const li = e.pointerType === 'mouse' && (e.target as Element).closest('li');
    if (li) setRow({ y: li.offsetTop, height: li.offsetHeight });
  };

  return (
    <ul className={`hover-list ${className}`} onPointerOver={follow} onPointerLeave={() => setRow(null)}>
      <AnimatePresence>
        {row && (
          <motion.li
            key="highlight" className="hover-list__highlight" role="presentation" aria-hidden
            initial={{ opacity: 0, ...row }} animate={{ opacity: 1, ...row }} exit={{ opacity: 0 }}
            transition={{ ...SPRING, duration: 0.28, opacity: { duration: 0.12 } }}
          />
        )}
      </AnimatePresence>
      {children}
    </ul>
  );
}

/** The pill behind the selected tab. Goes inside a positioned row of `aria-pressed` buttons. */
export function TabIndicator({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const tabs = ref.current!.parentElement!;
    const measure = () => {
      const tab = tabs.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (tab) setBox({ left: tab.offsetLeft, width: tab.offsetWidth });
    };
    measure();
    // Fonts loading and counts changing both resize the buttons
    const observer = new ResizeObserver(measure);
    for (const tab of tabs.querySelectorAll('button')) observer.observe(tab);
    return () => observer.disconnect();
  }, [value]);

  return <span ref={ref} className="tabs__indicator" aria-hidden style={box ? { width: box.width, transform: `translateX(${box.left}px)` } : { opacity: 0 }} />;
}

/** Overlapping faces that spread out on hover. */
export function AvatarGroup({ people, max = 4, meId }: { people: { id: string; name: string }[]; max?: number; meId?: string }) {
  const [spread, setSpread] = useState(false);
  if (people.length === 0) return null;
  const hidden = people.length - max;
  const marginLeft = spread ? 3 : -5;

  return (
    <span
      className="faces" role="img" aria-label={people.map(p => (p.id === meId ? 'You' : p.name)).join(', ')}
      onPointerEnter={e => setSpread(e.pointerType === 'mouse')} onPointerLeave={() => setSpread(false)}
    >
      {people.slice(0, max).map((p, i) => (
        <motion.span key={p.id} title={p.id === meId ? 'You' : p.name} initial={false} animate={{ marginLeft: i ? marginLeft : 0 }} transition={{ ...SPRING, delay: i * 0.03 }} style={{ zIndex: max - i }}>
          <Avatar name={p.name} me={p.id === meId} size="sm" />
        </motion.span>
      ))}
      {hidden > 0 && <motion.span initial={false} animate={{ marginLeft }} transition={SPRING}><span className="avatar avatar--sm">+{hidden}</span></motion.span>}
    </span>
  );
}

/** On/off switch. The thumb is square when off and round when on. Stays focusable while disabled, so saving doesn't drop the keyboard's place. */
export function Switch({ checked, label, disabled, onChange }: { checked: boolean; label: string; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} aria-disabled={disabled} className="switch" onClick={() => { if (!disabled) onChange(!checked); }}>
      <motion.span initial={false} animate={{ x: checked ? 20 : 0, borderRadius: checked ? 10 : 5 }} transition={SPRING} />
    </button>
  );
}

import { motion } from 'motion/react';
import type { Challenge } from '../types';
import {
  Bot, Branch, Bug, ChartIcon, Cloud, Code, Database, Idea, Learn, Mic, Palette, Pen, ScanDoc, ShieldIcon, Speed, Target,
  type Icon,
} from './icons';
import { SPRING } from './smoothui';

// First match wins, so the more specific subjects come first
const SUBJECTS: [RegExp, Icon][] = [
  [/fraud|secur|threat|risk|complian/, ShieldIcon],
  [/voice|speech|audio|\bcalls?\b/, Mic],
  [/creative|image|design|brand|video/, Palette],
  [/coach|train|learn|onboard/, Learn],
  [/frd|brd|requirement|generator|draft|proposal/, Pen],
  [/document|extract|ocr|pdf|invoice|contract/, ScanDoc],
  [/cloud|cost|aws|azure|gcp|kubernetes|infra/, Cloud],
  [/\bci\b|pipeline|deploy|release|devops/, Branch],
  [/latency|performance|speed|load/, Speed],
  [/dashboard|report|analytic|forecast/, ChartIcon],
  [/\bbugs?\b|test|\bqa\b/, Bug],
  [/data|sql|warehouse|\betl\b/, Database],
  [/\bbot\b|agent|chat|assistant/, Bot],
  [/\bai\b|\bml\b|model|llm|research/, Idea],
  [/cod(e|ing)|api|develop|engineer/, Code],
];

const iconFor = (c: Pick<Challenge, 'title' | 'category'>) => {
  const find = (text: string) => SUBJECTS.find(([words]) => words.test(text.toLowerCase()))?.[1];
  return find(c.title ?? '') ?? find(c.category ?? '') ?? Target;
};

/** The subject of a challenge. Grey is closed, dashed is a draft. */
export default function ChallengeIcon({ challenge: c, layoutId }: { challenge: Challenge; layoutId?: string }) {
  const Icon = iconFor(c);
  return <motion.span layoutId={layoutId} transition={SPRING} className={`tile tile--${c.status}`} aria-hidden><Icon /></motion.span>;
}

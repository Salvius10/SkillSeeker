import {
  Bot, Brain, Bug, ChartColumn, Cloud, Code, Database, FilePen, FileSearch, Gauge, GitBranch, GraduationCap, Mic, Palette, ShieldAlert, Target,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { Challenge } from '../types';
import { SPRING } from './smoothui';

// First match wins, so the more specific subjects come first
const SUBJECTS: [RegExp, LucideIcon][] = [
  [/fraud|secur|threat|risk|complian/, ShieldAlert],
  [/voice|speech|audio|\bcalls?\b/, Mic],
  [/creative|image|design|brand|video/, Palette],
  [/coach|train|learn|onboard/, GraduationCap],
  [/frd|brd|requirement|generator|draft|proposal/, FilePen],
  [/document|extract|ocr|pdf|invoice|contract/, FileSearch],
  [/cloud|cost|aws|azure|gcp|kubernetes|infra/, Cloud],
  [/\bci\b|pipeline|deploy|release|devops/, GitBranch],
  [/latency|performance|speed|load/, Gauge],
  [/dashboard|report|analytic|forecast/, ChartColumn],
  [/\bbugs?\b|test|\bqa\b/, Bug],
  [/data|sql|warehouse|\betl\b/, Database],
  [/\bbot\b|agent|chat|assistant/, Bot],
  [/\bai\b|\bml\b|model|llm|research/, Brain],
  [/cod(e|ing)|api|develop|engineer/, Code],
];

const iconFor = (c: Pick<Challenge, 'title' | 'category'>) => {
  const find = (text: string) => SUBJECTS.find(([words]) => words.test(text.toLowerCase()))?.[1];
  return find(c.title ?? '') ?? find(c.category ?? '') ?? Target;
};

/** The subject of a challenge. Grey is closed, dashed is a draft. */
export default function ChallengeIcon({ challenge: c, layoutId }: { challenge: Challenge; layoutId?: string }) {
  const Icon = iconFor(c);
  return <motion.span layoutId={layoutId} transition={SPRING} className={`tile tile--${c.status}`} aria-hidden><Icon size={20} strokeWidth={2} /></motion.span>;
}

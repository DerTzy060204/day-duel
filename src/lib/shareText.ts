import type { LetterState } from '../games/types';
import { formatClock, utcDateKey } from './dates';

const STANDARD: Record<LetterState, string> = { correct: '🟩', present: '🟨', absent: '⬛' };
const CONTRAST: Record<LetterState, string> = { correct: '🟧', present: '🟦', absent: '⬛' };

export function emojiGrid(feedback: LetterState[][], highContrast: boolean): string {
  const map = highContrast ? CONTRAST : STANDARD;
  return feedback.map((row) => row.map((s) => map[s]).join('')).join('\n');
}

/** `?challenge=<userId>&date=<YYYY-MM-DD>` link; guests (no account id) just get the plain game URL. */
export function buildDuelUrl(userId: string | null, dateKey: string = utcDateKey()): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  if (!userId) return base;
  const params = new URLSearchParams({ challenge: userId, date: dateKey });
  return `${base}?${params.toString()}`;
}

export interface ShareTextInput {
  puzzleNumber: number;
  solved: boolean;
  attempts: number;
  timeMs: number;
  usedHint: boolean;
  streak: number;
  feedback: LetterState[][];
  highContrast: boolean;
  duelUrl: string;
  maxAttempts?: number;
}

export function buildShareText(i: ShareTextInput): string {
  const max = i.maxAttempts ?? 6;
  const score = i.solved ? `${i.attempts}/${max}` : `X/${max}`;
  const header = [`DayDuel #${i.puzzleNumber}`, score, `⏱ ${formatClock(i.timeMs)}`];
  if (i.streak > 0) header.push(`🔥 ${i.streak}`);
  const lines = [
    header.join(' · '),
    i.usedHint ? '💡 Used Hint' : 'No Hint',
    '',
    emojiGrid(i.feedback, i.highContrast),
    '',
    `Think you can beat me? ${i.duelUrl}`,
  ];
  return lines.join('\n');
}

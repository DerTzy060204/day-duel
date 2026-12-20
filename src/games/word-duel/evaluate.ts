import type { LetterState } from '../types';

/**
 * Classic two-pass evaluation that handles duplicate letters correctly:
 *  1. mark exact matches (green) and count the answer letters that remain unmatched
 *  2. for the rest, mark "present" (yellow) only while unmatched copies remain
 */
export function evaluateGuess(guess: string, answer: string): LetterState[] {
  const g = guess.toLowerCase();
  const a = answer.toLowerCase();
  const result: LetterState[] = Array<LetterState>(g.length).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < g.length; i++) {
    if (g[i] === a[i]) {
      result[i] = 'correct';
    } else {
      remaining[a[i]] = (remaining[a[i]] ?? 0) + 1;
    }
  }
  for (let i = 0; i < g.length; i++) {
    if (result[i] === 'correct') continue;
    if ((remaining[g[i]] ?? 0) > 0) {
      result[i] = 'present';
      remaining[g[i]] -= 1;
    }
  }
  return result;
}

export const STATE_PRIORITY: Record<LetterState, number> = { absent: 0, present: 1, correct: 2 };

/** Highest-priority state seen for every letter across the given rows. */
export function keyboardStates(
  guesses: readonly string[],
  feedback: readonly LetterState[][],
): Record<string, LetterState> {
  const out: Record<string, LetterState> = {};
  for (let r = 0; r < feedback.length; r++) {
    const word = guesses[r];
    for (let i = 0; i < word.length; i++) {
      const letter = word[i];
      const next = feedback[r][i];
      const prev = out[letter];
      if (!prev || STATE_PRIORITY[next] > STATE_PRIORITY[prev]) out[letter] = next;
    }
  }
  return out;
}

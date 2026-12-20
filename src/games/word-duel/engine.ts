import type { DailyPuzzleEngine, GuessValidation, LetterState } from '../types';
import { getDailyAnswer, getPuzzleNumber, getScramble } from './daily';
import { evaluateGuess } from './evaluate';
import { isValidGuess } from './dictionary';

export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

export interface WordPuzzle {
  dateKey: string;
  answer: string;
}

export const wordDuelEngine: DailyPuzzleEngine<WordPuzzle, string, LetterState[]> = {
  id: 'word-duel',
  title: 'Daily Word & Anagram Duel',
  maxAttempts: MAX_ATTEMPTS,
  getPuzzleNumber,
  getPuzzle: (dateKey) => ({ dateKey, answer: getDailyAnswer(dateKey) }),
  validateGuess(guess): GuessValidation {
    if (!/^[a-z]*$/i.test(guess)) return { ok: false, reason: 'invalid-chars' };
    if (guess.length < WORD_LENGTH) return { ok: false, reason: 'too-short' };
    if (!isValidGuess(guess)) return { ok: false, reason: 'not-in-list' };
    return { ok: true };
  },
  evaluateGuess: (guess, puzzle) => evaluateGuess(guess, puzzle.answer),
  isSolved: (feedback) => feedback.length === WORD_LENGTH && feedback.every((s) => s === 'correct'),
  getHint: (_puzzle, dateKey) => getScramble(dateKey),
};

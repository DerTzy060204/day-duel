import { TARGET_WORDS } from './targetWords';
import { EXTRA_WORDS } from './extraWords';

/** Every accepted guess: all possible targets plus a broader dictionary. */
export const VALID_GUESSES: ReadonlySet<string> = new Set([...TARGET_WORDS, ...EXTRA_WORDS]);

export function isValidGuess(word: string): boolean {
  return VALID_GUESSES.has(word.toLowerCase());
}

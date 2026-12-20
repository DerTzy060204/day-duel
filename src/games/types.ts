/**
 * Shared contracts for every DayDuel daily puzzle mode.
 *
 * Auth, streaks, leaderboards and sharing only ever see `DayResult`
 * (see ../types.ts) — they never touch mode-specific puzzle internals — so a
 * new mode (Mini-Crossword, Mini-Sudoku, Pattern Match…) only has to
 * implement `DailyPuzzleEngine` and ship its own board UI.
 */

export type LetterState = 'correct' | 'present' | 'absent';

export interface GuessValidation {
  ok: boolean;
  reason?: 'too-short' | 'not-in-list' | 'invalid-chars';
}

export interface DailyPuzzleEngine<Puzzle = unknown, Guess = string, Feedback = unknown> {
  /** Stable identifier, also used as a storage namespace for future modes. */
  readonly id: string;
  readonly title: string;
  readonly maxAttempts: number;
  /** 1-based puzzle number for a UTC date key (YYYY-MM-DD). */
  getPuzzleNumber(dateKey: string): number;
  /** Deterministic puzzle for a UTC date key — identical for every player. */
  getPuzzle(dateKey: string): Puzzle;
  validateGuess(guess: Guess): GuessValidation;
  evaluateGuess(guess: Guess, puzzle: Puzzle): Feedback;
  isSolved(feedback: Feedback): boolean;
  /** Optional bonus hint shown on request. */
  getHint?(puzzle: Puzzle, dateKey: string): string;
}

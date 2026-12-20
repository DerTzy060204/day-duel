import { wordDuelEngine } from './word-duel/engine';

/**
 * Registry of available daily modes. Add `miniCrossword`, `miniSudoku`, `patternMatch`…
 * here — the shared auth / streak / leaderboard / share layers only depend on `DayResult`.
 */
export const ENGINES = {
  'word-duel': wordDuelEngine,
} as const;

export type GameModeId = keyof typeof ENGINES;

export const ACTIVE_MODE: GameModeId = 'word-duel';
export const activeEngine = ENGINES[ACTIVE_MODE];

export type { DailyPuzzleEngine, LetterState } from './types';

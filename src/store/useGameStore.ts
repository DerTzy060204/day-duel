import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { activeEngine } from '../games';
import type { LetterState } from '../games/types';
import { WORD_LENGTH } from '../games/word-duel/engine';
import { computeStats, type History } from '../lib/streakCalculator';
import { utcDateKey } from '../lib/dates';
import type { DayResult, Stats } from '../types';
import { useUiStore } from './useUiStore';

export type GameStatus = 'playing' | 'won' | 'lost';
export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemePref;
  highContrast: boolean;
}

/** Safety net so a stalled animation can never leave the board locked. */
const REVEAL_FALLBACK_MS = 2400;

interface DayState {
  dateKey: string;
  guesses: string[];
  feedback: LetterState[][];
  currentGuess: string;
  status: GameStatus;
  usedHint: boolean;
  hintOpen: boolean;
  timerStarted: boolean;
  /** Time banked while the timer was running (excludes the current running stretch). */
  elapsedMs: number;
  /** Epoch ms when the current running stretch began; null when paused / stopped / not started. */
  runningSince: number | null;
}

interface GameState extends DayState {
  history: History;
  /** Highest best-streak already recorded in the cloud (never lowered by local data). */
  bestStreakFloor: number;
  settings: Settings;
  hasSeenHowTo: boolean;
  authPromptedDay: string | null;

  // transient UI state (not persisted)
  revealing: boolean;
  shakeKey: number;

  typeLetter: (letter: string) => void;
  deleteLetter: () => void;
  submitGuess: () => void;
  finishReveal: () => void;

  toggleHint: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  /** Bank elapsed time into `elapsedMs` so a reload/crash loses at most a few seconds. */
  checkpointTimer: () => void;

  /** Switch to the current UTC day if the stored one is stale. Returns true if the day changed. */
  syncDay: () => boolean;
  adoptTodayFromHistory: () => void;
  replaceHistory: (history: History, bestStreakFloor: number) => void;
  resetLocalProgress: () => void;

  updateSettings: (patch: Partial<Settings>) => void;
  markHowToSeen: () => void;
  markAuthPrompted: () => void;
}

function freshDay(dateKey: string): DayState {
  return {
    dateKey,
    guesses: [],
    feedback: [],
    currentGuess: '',
    status: 'playing',
    usedHint: false,
    hintOpen: false,
    timerStarted: false,
    elapsedMs: 0,
    runningSince: null,
  };
}

function dayFromResult(result: DayResult): DayState {
  const puzzle = activeEngine.getPuzzle(result.dateKey);
  return {
    dateKey: result.dateKey,
    guesses: result.words,
    feedback: result.words.map((w) => activeEngine.evaluateGuess(w, puzzle)),
    currentGuess: '',
    status: result.solved ? 'won' : 'lost',
    usedHint: result.usedHint,
    hintOpen: false,
    timerStarted: true,
    elapsedMs: result.timeMs,
    runningSince: null,
  };
}

export function elapsedAt(s: Pick<DayState, 'elapsedMs' | 'runningSince'>, now: number): number {
  return s.elapsedMs + (s.runningSince != null ? Math.max(0, now - s.runningSince) : 0);
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...freshDay(utcDateKey()),
      history: {},
      bestStreakFloor: 0,
      settings: { theme: 'system', highContrast: false },
      hasSeenHowTo: false,
      authPromptedDay: null,
      revealing: false,
      shakeKey: 0,

      typeLetter: (raw) => {
        const s = get();
        const letter = raw.toLowerCase();
        if (s.status !== 'playing' || s.revealing) return;
        if (!/^[a-z]$/.test(letter) || s.currentGuess.length >= WORD_LENGTH) return;
        if (!s.timerStarted) {
          // the solve timer starts on the very first letter
          set({ timerStarted: true, runningSince: document.hidden ? null : Date.now() });
        }
        set({ currentGuess: s.currentGuess + letter });
      },

      deleteLetter: () => {
        const s = get();
        if (s.status !== 'playing' || s.revealing || !s.currentGuess) return;
        set({ currentGuess: s.currentGuess.slice(0, -1) });
      },

      submitGuess: () => {
        const s = get();
        if (s.status !== 'playing' || s.revealing) return;
        const ui = useUiStore.getState();
        const reject = (message: string) => {
          set({ shakeKey: s.shakeKey + 1 });
          ui.toast(message);
        };

        const guess = s.currentGuess;
        const check = activeEngine.validateGuess(guess);
        if (!check.ok) {
          reject(check.reason === 'too-short' ? 'Not enough letters' : 'Not in word list');
          return;
        }

        const puzzle = activeEngine.getPuzzle(s.dateKey);
        const row = activeEngine.evaluateGuess(guess, puzzle);
        const guesses = [...s.guesses, guess];
        const feedback = [...s.feedback, row];
        const solved = activeEngine.isSolved(row);
        const exhausted = guesses.length >= activeEngine.maxAttempts;
        const status: GameStatus = solved ? 'won' : exhausted ? 'lost' : 'playing';

        const patch: Partial<GameState> = {
          guesses,
          feedback,
          currentGuess: '',
          status,
          revealing: true,
        };

        if (status !== 'playing') {
          // stop the clock and record the day
          const now = Date.now();
          const timeMs = Math.round(elapsedAt(s, now));
          patch.elapsedMs = timeMs;
          patch.runningSince = null;
          const result: DayResult = {
            dateKey: s.dateKey,
            puzzleNumber: activeEngine.getPuzzleNumber(s.dateKey),
            solved,
            attempts: guesses.length,
            timeMs,
            usedHint: s.usedHint,
            words: guesses,
          };
          patch.history = { ...s.history, [s.dateKey]: result };
        }
        set(patch);
        setTimeout(() => get().finishReveal(), REVEAL_FALLBACK_MS);
      },

      finishReveal: () => {
        if (get().revealing) set({ revealing: false });
      },

      toggleHint: () => {
        const s = get();
        if (s.status !== 'playing') return;
        // revealing the hint is permanent for scoring; hiding it again only collapses the chips
        set({ hintOpen: !s.hintOpen, usedHint: s.usedHint || !s.hintOpen });
      },

      pauseTimer: () => {
        const s = get();
        if (s.runningSince == null) return;
        set({ elapsedMs: s.elapsedMs + Math.max(0, Date.now() - s.runningSince), runningSince: null });
      },

      resumeTimer: () => {
        const s = get();
        if (s.status !== 'playing' || !s.timerStarted || s.runningSince != null || document.hidden) return;
        set({ runningSince: Date.now() });
      },

      checkpointTimer: () => {
        const s = get();
        if (s.runningSince == null) return;
        const now = Date.now();
        set({ elapsedMs: s.elapsedMs + Math.max(0, now - s.runningSince), runningSince: now });
      },

      syncDay: () => {
        const s = get();
        const today = utcDateKey();
        if (s.dateKey === today) return false;
        const saved = s.history[today];
        set({ ...(saved ? dayFromResult(saved) : freshDay(today)), revealing: false });
        return true;
      },

      adoptTodayFromHistory: () => {
        const s = get();
        const saved = s.history[s.dateKey];
        if (!saved) return;
        // a recorded result (e.g. played on another device) always locks today's board
        if (s.status === 'playing' || s.guesses.join() !== saved.words.join()) {
          set({ ...dayFromResult(saved), revealing: false });
        }
      },

      replaceHistory: (history, bestStreakFloor) => set({ history, bestStreakFloor }),

      resetLocalProgress: () =>
        set({ ...freshDay(utcDateKey()), history: {}, bestStreakFloor: 0, revealing: false, authPromptedDay: null }),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      markHowToSeen: () => set({ hasSeenHowTo: true }),
      markAuthPrompted: () => set({ authPromptedDay: get().dateKey }),
    }),
    {
      name: 'dayduel:game:v1',
      version: 1,
      partialize: (s) => ({
        dateKey: s.dateKey,
        guesses: s.guesses,
        feedback: s.feedback,
        currentGuess: s.currentGuess,
        status: s.status,
        usedHint: s.usedHint,
        hintOpen: s.hintOpen,
        timerStarted: s.timerStarted,
        elapsedMs: s.elapsedMs,
        history: s.history,
        bestStreakFloor: s.bestStreakFloor,
        settings: s.settings,
        hasSeenHowTo: s.hasSeenHowTo,
        authPromptedDay: s.authPromptedDay,
      }),
    },
  ),
);

/** Today's recorded result, if the round is finished. */
export function selectTodayResult(s: Pick<GameState, 'history' | 'dateKey'>): DayResult | undefined {
  return s.history[s.dateKey];
}

export function statsFor(s: Pick<GameState, 'history' | 'dateKey' | 'bestStreakFloor'>): Stats {
  return computeStats(s.history, s.dateKey, s.bestStreakFloor);
}

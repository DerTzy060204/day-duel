import { useMemo } from 'react';
import { BarChart3, Flame, Lightbulb, Share2, Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { NextPuzzleCountdown } from './board/NextPuzzleCountdown';
import { FacebookIcon } from './common/FacebookIcon';
import { activeEngine } from '../games';
import { formatClock } from '../lib/dates';
import { formatResultLabel } from '../lib/ranking';
import { computeStats } from '../lib/streakCalculator';
import { selectTodayResult, useGameStore } from '../store/useGameStore';
import { useAuthStore } from '../store/useAuthStore';
import { useUiStore } from '../store/useUiStore';

/** Shown in place of the keyboard once today's puzzle is locked (solved or out of guesses). */
export function ResultPanel() {
  const result = useGameStore(selectTodayResult);
  const history = useGameStore((s) => s.history);
  const dateKey = useGameStore((s) => s.dateKey);
  const floor = useGameStore((s) => s.bestStreakFloor);
  const user = useAuthStore((s) => s.user);
  const openModal = useUiStore((s) => s.openModal);

  const streak = useMemo(() => computeStats(history, dateKey, floor).currentStreak, [history, dateKey, floor]);
  const answer = useMemo(() => activeEngine.getPuzzle(dateKey).answer, [dateKey]);

  if (!result) return null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      aria-label="Today's result"
      className="mx-auto w-full max-w-md space-y-4 px-4"
    >
      <div className="text-center">
        <div className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {result.solved ? 'Solved' : 'Not this time'}
        </div>
        <div className="mt-1 flex items-center justify-center gap-3">
          <span className="text-4xl font-extrabold tabular-nums">
            {result.solved ? formatResultLabel(result) : `X/${activeEngine.maxAttempts}`}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold tabular-nums dark:bg-slate-800">
            {formatClock(result.timeMs)}
          </span>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-sm font-bold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
              <Flame className="h-4 w-4" aria-hidden /> {streak}
            </span>
          )}
        </div>
        <div className="mt-2">
          {result.usedHint ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              <Lightbulb className="h-3 w-3" aria-hidden /> Used Hint
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              No Hint
            </span>
          )}
        </div>
        {!result.solved && (
          <p className="mt-3 text-sm">
            The word was <strong className="uppercase tracking-widest">{answer}</strong>
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => openModal('share')} className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white dark:bg-white dark:text-slate-900">
          <Share2 className="h-4 w-4" aria-hidden /> Share
        </button>
        <button type="button" onClick={() => openModal('leaderboard')} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-3 text-sm font-bold dark:border-slate-700">
          <Trophy className="h-4 w-4" aria-hidden /> Ranks
        </button>
        <button type="button" onClick={() => openModal('stats')} className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-3 text-sm font-bold dark:border-slate-700">
          <BarChart3 className="h-4 w-4" aria-hidden /> Stats
        </button>
      </div>

      {!user && (
        <button
          type="button"
          onClick={() => openModal('auth', { authReason: 'finish' })}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1877F2] py-3 text-sm font-bold text-white"
        >
          <FacebookIcon className="h-4 w-4" /> Continue with Facebook to save your streak
        </button>
      )}

      <NextPuzzleCountdown />
    </motion.section>
  );
}

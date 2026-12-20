import { useMemo } from 'react';
import { ModalShell } from './ModalShell';
import { formatClock } from '../../lib/dates';
import { computeStats } from '../../lib/streakCalculator';
import { selectTodayResult, useGameStore } from '../../store/useGameStore';
import { useUiStore } from '../../store/useUiStore';
import { useAuthStore } from '../../store/useAuthStore';

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="text-center">
      <div className="text-3xl font-extrabold tabular-nums">{value}</div>
      <div className="mt-0.5 text-[11px] font-semibold uppercase leading-tight tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </div>
    </div>
  );
}

export function StatsModal() {
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const user = useAuthStore((s) => s.user);
  const history = useGameStore((s) => s.history);
  const dateKey = useGameStore((s) => s.dateKey);
  const floor = useGameStore((s) => s.bestStreakFloor);
  const today = useGameStore(selectTodayResult);

  const stats = useMemo(() => computeStats(history, dateKey, floor), [history, dateKey, floor]);
  const max = Math.max(1, ...stats.distribution);
  const highlight = today?.solved ? today.attempts : null;

  return (
    <ModalShell title="Your Stats" onClose={closeModal}>
      <div className="grid grid-cols-3 gap-y-5">
        <Stat value={stats.currentStreak} label="Current streak" />
        <Stat value={stats.maxStreak} label="Best streak" />
        <Stat value={stats.played} label="Games played" />
        <Stat value={`${stats.winPct}%`} label="Win %" />
        <Stat value={stats.avgSolveMs != null ? formatClock(stats.avgSolveMs) : '–'} label="Avg solve time" />
        <Stat value={stats.wins} label="Wins" />
      </div>

      <h3 className="mb-2 mt-7 text-sm font-extrabold uppercase tracking-wide">Guess distribution</h3>
      <div className="space-y-1.5" role="list" aria-label="Guess distribution">
        {stats.distribution.map((count, i) => {
          const pct = (count / max) * 100;
          const isToday = highlight === i + 1;
          return (
            <div key={i} role="listitem" aria-label={`Solved in ${i + 1} guesses: ${count} times`} className="flex items-center gap-2">
              <span className="w-3 text-sm font-bold tabular-nums" aria-hidden>
                {i + 1}
              </span>
              <div className="flex-1">
                <div
                  className={`flex h-6 items-center justify-end rounded-sm px-2 text-xs font-bold text-white ${
                    isToday ? 'bg-correct' : 'bg-slate-500 dark:bg-slate-600'
                  }`}
                  style={{ width: `${Math.max(pct, 8)}%` }}
                >
                  {count}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!user && (
        <button
          type="button"
          onClick={() => openModal('auth', { authReason: 'header' })}
          className="mt-6 w-full rounded-xl bg-[#1877F2] py-3 text-sm font-bold text-white"
        >
          Log in with Facebook to sync these stats everywhere
        </button>
      )}
    </ModalShell>
  );
}

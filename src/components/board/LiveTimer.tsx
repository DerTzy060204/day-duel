import { memo, useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { elapsedAt, useGameStore } from '../../store/useGameStore';
import { formatClock } from '../../lib/dates';

/**
 * Isolated, memoized timer. It owns its own 250 ms ticker and subscribes only to the three timer
 * fields in the store, so the board and keyboard never re-render while it counts.
 */
function LiveTimerImpl() {
  const elapsedMs = useGameStore((s) => s.elapsedMs);
  const runningSince = useGameStore((s) => s.runningSince);
  const timerStarted = useGameStore((s) => s.timerStarted);
  const status = useGameStore((s) => s.status);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (runningSince == null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [runningSince]);

  const ms = elapsedAt({ elapsedMs, runningSince }, now);
  const paused = status === 'playing' && timerStarted && runningSince == null;

  return (
    <span
      role="timer"
      aria-label={`Solve time ${formatClock(ms)}${paused ? ', paused' : ''}`}
      className={`inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold tabular-nums dark:bg-slate-800 ${
        paused ? 'text-slate-400' : 'text-slate-700 dark:text-slate-200'
      }`}
    >
      <Timer className="h-4 w-4" aria-hidden />
      {formatClock(ms)}
      {paused && <span className="text-[10px] font-medium uppercase tracking-wide">paused</span>}
    </span>
  );
}

export const LiveTimer = memo(LiveTimerImpl);

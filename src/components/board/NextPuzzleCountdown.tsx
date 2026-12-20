import { memo, useEffect, useState } from 'react';
import { formatCountdown, msUntilNextUtcDay } from '../../lib/dates';

/** Live countdown to the next UTC-midnight puzzle. Self-contained so it ticks in isolation. */
function NextPuzzleCountdownImpl() {
  const [ms, setMs] = useState(() => msUntilNextUtcDay());

  useEffect(() => {
    const id = setInterval(() => setMs(msUntilNextUtcDay()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="text-center" role="timer" aria-label="Time until the next puzzle">
      <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
        Next puzzle in
      </div>
      <div className="text-3xl font-extrabold tabular-nums">{formatCountdown(ms)}</div>
    </div>
  );
}

export const NextPuzzleCountdown = memo(NextPuzzleCountdownImpl);

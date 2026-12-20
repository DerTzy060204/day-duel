import { memo } from 'react';
import { Lightbulb } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { activeEngine } from '../../games';
import { useGameStore } from '../../store/useGameStore';

/** Optional scrambled-letter bonus hint. Revealing it flags the round as "Used Hint" on the score card. */
function HintPanelImpl() {
  const dateKey = useGameStore((s) => s.dateKey);
  const hintOpen = useGameStore((s) => s.hintOpen);
  const usedHint = useGameStore((s) => s.usedHint);
  const status = useGameStore((s) => s.status);
  const toggleHint = useGameStore((s) => s.toggleHint);

  const scramble = activeEngine.getHint?.(activeEngine.getPuzzle(dateKey), dateKey) ?? '';

  return (
    <div className="flex min-h-[2rem] items-center gap-2">
      <button
        type="button"
        onClick={toggleHint}
        disabled={status !== 'playing'}
        aria-pressed={hintOpen}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold transition-colors disabled:opacity-60 ${
          usedHint
            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
        }`}
      >
        <Lightbulb className="h-4 w-4" aria-hidden />
        {hintOpen ? 'Hide hint' : usedHint ? 'Show hint' : 'Hint'}
      </button>

      <AnimatePresence initial={false}>
        {hintOpen && status === 'playing' && (
          <motion.div
            key="scramble"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            className="flex items-center gap-1"
            role="group"
            aria-label={`Scrambled letters: ${scramble.split('').join(' ').toUpperCase()}`}
          >
            {scramble.split('').map((l, i) => (
              <span
                key={i}
                aria-hidden
                className="flex h-7 w-7 items-center justify-center rounded bg-amber-100 text-sm font-extrabold uppercase text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
              >
                {l}
              </span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const HintPanel = memo(HintPanelImpl);

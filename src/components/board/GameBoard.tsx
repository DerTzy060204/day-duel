import { useMemo } from 'react';
import { activeEngine } from '../../games';
import { useGameStore } from '../../store/useGameStore';
import { TileRow } from './TileRow';

const ROWS = Array.from({ length: activeEngine.maxAttempts }, (_, i) => i);

const STATE_SPOKEN = { correct: 'correct', present: 'wrong spot', absent: 'not in word' } as const;

/**
 * The 6×5 grid. Only reads store slices, and hands each memoized row stable props, so a keystroke
 * re-renders one row (one tile) and the 1-second timer re-renders nothing here at all.
 */
export function GameBoard() {
  const guesses = useGameStore((s) => s.guesses);
  const feedback = useGameStore((s) => s.feedback);
  const currentGuess = useGameStore((s) => s.currentGuess);
  const status = useGameStore((s) => s.status);
  const revealing = useGameStore((s) => s.revealing);
  const shakeKey = useGameStore((s) => s.shakeKey);
  const finishReveal = useGameStore((s) => s.finishReveal);

  const activeRow = status === 'playing' && !revealing ? guesses.length : -1;
  const winRow = status === 'won' && !revealing ? guesses.length - 1 : -1;

  // screen-reader summary of the most recent completed row
  const announcement = useMemo(() => {
    if (revealing || feedback.length === 0) return '';
    const r = feedback.length - 1;
    const parts = guesses[r].split('').map((l, i) => `${l.toUpperCase()} ${STATE_SPOKEN[feedback[r][i]]}`);
    return `Guess ${r + 1}: ${parts.join(', ')}.`;
  }, [revealing, feedback, guesses]);

  return (
    <>
      <div
        role="grid"
        aria-label="Word guess board, 6 rows of 5 letters"
        className="grid w-full grid-rows-6 gap-1.5"
        // keep the board fully visible above the keyboard on short screens
        style={{ width: 'clamp(13rem, calc((100dvh - 21rem) * 5 / 6), 21rem)' }}
      >
        {ROWS.map((r) => {
          const submitted = r < guesses.length;
          const word = submitted ? guesses[r] : r === activeRow ? currentGuess : '';
          return (
            <TileRow
              key={r}
              rowIndex={r}
              word={word}
              feedback={submitted ? feedback[r] : null}
              shakeKey={r === activeRow ? shakeKey : 0}
              wave={r === winRow}
              onFlipEnd={finishReveal}
            />
          );
        })}
      </div>
      <p className="sr-only-live" role="status" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}

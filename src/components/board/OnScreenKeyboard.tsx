import { memo, useCallback, useMemo } from 'react';
import { Delete } from 'lucide-react';
import type { LetterState } from '../../games/types';
import { keyboardStates } from '../../games/word-duel/evaluate';
import { useGameStore } from '../../store/useGameStore';

const ROWS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];

const STATE_CLASS: Record<LetterState | 'none', string> = {
  none: 'bg-slate-200 text-slate-900 active:bg-slate-300 dark:bg-slate-600 dark:text-white dark:active:bg-slate-500',
  correct: 'bg-correct text-white',
  present: 'bg-present text-white',
  absent: 'bg-absent text-white dark:bg-slate-800',
};

const STATE_SPOKEN: Record<LetterState | 'none', string> = {
  none: '',
  correct: ', correct',
  present: ', in word, wrong spot',
  absent: ', not in word',
};

interface KeyProps {
  value: string; // a letter, '+' (enter) or '-' (backspace)
  state: LetterState | 'none';
  onPress: (value: string) => void;
}

function KeyImpl({ value, state, onPress }: KeyProps) {
  const isEnter = value === '+';
  const isBack = value === '-';
  const label = isEnter ? 'Enter' : isBack ? 'Backspace' : `${value.toUpperCase()}${STATE_SPOKEN[state]}`;

  return (
    <button
      type="button"
      aria-label={label}
      // keep focus where it is so a physical Enter afterwards still submits the guess
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPress(value)}
      className={`flex h-14 select-none items-center justify-center rounded-md text-sm font-bold uppercase transition-colors duration-150 sm:h-[3.75rem] ${
        isEnter || isBack ? 'flex-[1.6] text-xs' : 'flex-1'
      } ${STATE_CLASS[isEnter || isBack ? 'none' : state]}`}
    >
      {isBack ? <Delete className="h-5 w-5" aria-hidden /> : isEnter ? 'Enter' : value}
    </button>
  );
}

/** Memoized so a key only re-renders when its own colour state changes. */
const Key = memo(KeyImpl);

export function OnScreenKeyboard() {
  const guesses = useGameStore((s) => s.guesses);
  const feedback = useGameStore((s) => s.feedback);
  const revealing = useGameStore((s) => s.revealing);
  const typeLetter = useGameStore((s) => s.typeLetter);
  const deleteLetter = useGameStore((s) => s.deleteLetter);
  const submitGuess = useGameStore((s) => s.submitGuess);

  // Key colours update only after the newest row has finished flipping.
  const states = useMemo(() => {
    const visible = revealing ? feedback.length - 1 : feedback.length;
    return keyboardStates(guesses.slice(0, visible), feedback.slice(0, visible));
  }, [guesses, feedback, revealing]);

  const onPress = useCallback(
    (value: string) => {
      if (value === '+') submitGuess();
      else if (value === '-') deleteLetter();
      else typeLetter(value);
    },
    [submitGuess, deleteLetter, typeLetter],
  );

  return (
    <div role="group" aria-label="On-screen keyboard" className="mx-auto flex w-full max-w-lg flex-col gap-1.5 px-1.5">
      {ROWS.map((row) => (
        <div key={row} className="flex gap-1.5 px-[3%] first:px-0">
          {row.split('').map((k) => (
            <Key key={k} value={k} state={states[k] ?? 'none'} onPress={onPress} />
          ))}
        </div>
      ))}
    </div>
  );
}

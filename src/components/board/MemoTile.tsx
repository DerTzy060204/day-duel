import { memo } from 'react';
import { motion } from 'framer-motion';
import type { LetterState } from '../../games/types';

export type TileState = LetterState | 'empty' | 'tbd';

export interface MemoTileProps {
  letter: string;
  state: TileState;
  row: number;
  col: number;
  /** Plays the staggered win bounce once the winning row has finished flipping. */
  wave: boolean;
  /** Only the last tile in a row reports when the flip finished. */
  onFlipEnd?: () => void;
}

export const FLIP_STAGGER = 0.26;
export const FLIP_DURATION = 0.5;

const STATE_LABEL: Record<TileState, string> = {
  empty: 'empty',
  tbd: 'not yet submitted',
  correct: 'correct',
  present: 'in word, wrong spot',
  absent: 'not in word',
};

const BACK_COLOR: Record<LetterState, string> = {
  correct: 'bg-correct border-correct',
  present: 'bg-present border-present',
  absent: 'bg-absent border-absent',
};

const FACE = 'absolute inset-0 flex select-none items-center justify-center rounded-md border-2 text-2xl font-extrabold uppercase sm:text-3xl';

/**
 * One board tile. Wrapped in React.memo so typing a letter or a ticking timer only re-renders the
 * single tile whose props changed. It is a real 3D flip: a front face and a pre-rotated back face.
 */
function MemoTileImpl({ letter, state, row, col, wave, onFlipEnd }: MemoTileProps) {
  const flipped = state === 'correct' || state === 'present' || state === 'absent';
  const filled = letter !== '';

  const label = `Row ${row + 1}, column ${col + 1}: ${filled ? letter.toUpperCase() : 'blank'}, ${STATE_LABEL[state]}`;

  return (
    <motion.div
      role="gridcell"
      aria-label={label}
      className="relative aspect-square w-full"
      style={{ perspective: 600 }}
      animate={wave ? { y: [0, -14, 0] } : { y: 0 }}
      transition={wave ? { duration: 0.55, delay: col * 0.1, ease: 'easeOut' } : { duration: 0 }}
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: 'preserve-3d' }}
        initial={false}
        animate={{ rotateX: flipped ? 180 : 0 }}
        transition={{ duration: FLIP_DURATION, delay: flipped ? col * FLIP_STAGGER : 0, ease: 'easeInOut' }}
        onAnimationComplete={() => {
          if (flipped) onFlipEnd?.();
        }}
      >
        {/* front: empty or typed-but-unsubmitted */}
        <div
          className={`${FACE} ${
            filled
              ? 'border-slate-500 text-slate-900 dark:border-slate-400 dark:text-white'
              : 'border-slate-300 dark:border-slate-700'
          }`}
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
          {filled && (
            <motion.span key={letter} initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={{ duration: 0.1 }}>
              {letter}
            </motion.span>
          )}
        </div>

        {/* back: coloured result */}
        <div
          className={`${FACE} text-white ${flipped ? BACK_COLOR[state as LetterState] : 'border-transparent'}`}
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
        >
          {letter}
        </div>
      </motion.div>
    </motion.div>
  );
}

export const MemoTile = memo(MemoTileImpl);

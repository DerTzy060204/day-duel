import { memo, useEffect } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import type { LetterState } from '../../games/types';
import { WORD_LENGTH } from '../../games/word-duel/engine';
import { MemoTile, type TileState } from './MemoTile';

export interface TileRowProps {
  rowIndex: number;
  /** Submitted word, or the in-progress guess for the active row. */
  word: string;
  feedback: LetterState[] | null;
  /** Incremented by the store when this (active) row should shake; 0 for every other row. */
  shakeKey: number;
  wave: boolean;
  onFlipEnd: () => void;
}

const COLS = Array.from({ length: WORD_LENGTH }, (_, i) => i);

function TileRowImpl({ rowIndex, word, feedback, shakeKey, wave, onFlipEnd }: TileRowProps) {
  const controls = useAnimationControls();

  useEffect(() => {
    if (shakeKey > 0) {
      void controls.start({
        x: [0, -9, 9, -7, 7, -4, 4, 0],
        transition: { duration: 0.45, ease: 'easeInOut' },
      });
    }
  }, [shakeKey, controls]);

  return (
    <motion.div role="row" animate={controls} className="grid grid-cols-5 gap-1.5">
      {COLS.map((col) => {
        const letter = word[col] ?? '';
        const state: TileState = feedback ? feedback[col] : letter ? 'tbd' : 'empty';
        return (
          <MemoTile
            key={col}
            letter={letter}
            state={state}
            row={rowIndex}
            col={col}
            wave={wave}
            onFlipEnd={col === WORD_LENGTH - 1 ? onFlipEnd : undefined}
          />
        );
      })}
    </motion.div>
  );
}

export const TileRow = memo(TileRowImpl);

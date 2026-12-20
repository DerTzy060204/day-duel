import { createRng, shuffle } from '../../lib/seedRng';
import { EPOCH_KEY, daysBetween } from '../../lib/dates';
import { TARGET_WORDS } from './targetWords';

const SEED_VERSION = 'dayduel:word:v1';
const cycleCache = new Map<number, readonly string[]>();

/** One seeded shuffle of the full target list per cycle ⇒ no repeats within a cycle. */
function orderForCycle(cycle: number): readonly string[] {
  let order = cycleCache.get(cycle);
  if (!order) {
    order = shuffle(TARGET_WORDS, createRng(`${SEED_VERSION}:cycle:${cycle}`));
    cycleCache.set(cycle, order);
  }
  return order;
}

/** 1-based puzzle number (puzzle #1 = EPOCH_KEY). */
export function getPuzzleNumber(dateKey: string): number {
  return daysBetween(EPOCH_KEY, dateKey) + 1;
}

/** The same answer for everyone on a given UTC date. */
export function getDailyAnswer(dateKey: string): string {
  const dayIndex = daysBetween(EPOCH_KEY, dateKey);
  const n = TARGET_WORDS.length;
  const cycle = Math.floor(dayIndex / n);
  const pos = ((dayIndex % n) + n) % n;
  return orderForCycle(cycle)[pos];
}

/** Deterministic anagram of the answer for the optional bonus hint. */
export function getScramble(dateKey: string): string {
  const answer = getDailyAnswer(dateKey);
  const rng = createRng(`${SEED_VERSION}:scramble:${dateKey}`);
  const letters = answer.split('');
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = shuffle(letters, rng).join('');
    if (candidate !== answer) return candidate;
  }
  // every shuffle matched the answer (e.g. all-identical letters): fall back to a rotation
  return answer.slice(1) + answer[0];
}

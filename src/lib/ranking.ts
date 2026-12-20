import type { LeaderboardRow, RankableResult } from '../types';

/**
 * Leaderboard ordering:
 * Solved before Failed → fewer guesses → faster solve time → no hint before hint.
 * Negative = `a` ranks ahead of `b`.
 */
export function compareResults(a: RankableResult, b: RankableResult): number {
  if (a.solved !== b.solved) return a.solved ? -1 : 1;
  if (a.attempts !== b.attempts) return a.attempts - b.attempts;
  if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
  if (a.usedHint !== b.usedHint) return a.usedHint ? 1 : -1;
  return 0;
}

export function sortAndRank<T extends Omit<LeaderboardRow, 'rank'>>(rows: T[]): (T & { rank: number })[] {
  const sorted = rows.slice().sort(compareResults);
  let rank = 0;
  return sorted.map((row, i) => {
    if (i === 0 || compareResults(sorted[i - 1], row) !== 0) rank = i + 1;
    return { ...row, rank };
  });
}

/** `3/6` for a solve, `X` for a miss. */
export function formatResultLabel(r: Pick<RankableResult, 'solved' | 'attempts'>, max = 6): string {
  return r.solved ? `${r.attempts}/${max}` : 'X';
}

export type DuelOutcome = 'win' | 'loss' | 'tie';

export function duelOutcome(mine: RankableResult, theirs: RankableResult): DuelOutcome {
  const c = compareResults(mine, theirs);
  return c < 0 ? 'win' : c > 0 ? 'loss' : 'tie';
}

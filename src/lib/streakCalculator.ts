import type { DayResult, Stats } from '../types';
import { addDays } from './dates';

export type History = Record<string, DayResult>;

const MAX_ATTEMPTS = 6;

/** Longest run of consecutive winning days anywhere in the history. */
export function longestStreak(history: History): number {
  const wins = Object.values(history)
    .filter((r) => r.solved)
    .map((r) => r.dateKey)
    .sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of wins) {
    run = prev !== null && addDays(prev, 1) === key ? run + 1 : 1;
    best = Math.max(best, run);
    prev = key;
  }
  return best;
}

/**
 * Current streak = consecutive winning days ending today (if today is already won)
 * or ending yesterday (if today is still open). A miss today, or a skipped day, breaks it.
 */
export function currentStreak(history: History, todayKey: string): number {
  const today = history[todayKey];
  let cursor: string;
  if (today) {
    if (!today.solved) return 0;
    cursor = todayKey;
  } else {
    cursor = addDays(todayKey, -1);
  }
  let streak = 0;
  while (history[cursor]?.solved) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function computeStats(history: History, todayKey: string, bestStreakFloor = 0): Stats {
  const results = Object.values(history);
  const wins = results.filter((r) => r.solved);
  const distribution = Array<number>(MAX_ATTEMPTS).fill(0);
  for (const r of wins) {
    if (r.attempts >= 1 && r.attempts <= MAX_ATTEMPTS) distribution[r.attempts - 1] += 1;
  }
  const timed = wins.filter((r) => r.timeMs > 0);
  const avgSolveMs = timed.length ? timed.reduce((sum, r) => sum + r.timeMs, 0) / timed.length : null;
  return {
    played: results.length,
    wins: wins.length,
    winPct: results.length ? Math.round((wins.length / results.length) * 100) : 0,
    currentStreak: currentStreak(history, todayKey),
    // never let a lower local value hide a higher record already stored in the cloud
    maxStreak: Math.max(longestStreak(history), bestStreakFloor),
    avgSolveMs,
    distribution,
  };
}

function isSane(r: DayResult): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(r.dateKey) &&
    r.attempts >= 1 &&
    r.attempts <= MAX_ATTEMPTS &&
    r.timeMs >= 0 &&
    (r.solved || r.attempts === MAX_ATTEMPTS)
  );
}

/**
 * Guest → account merge. A puzzle day can only be recorded once per account, so an
 * existing cloud result for a date always wins. Local-only days are queued for upload.
 */
export function mergeHistories(
  local: History,
  cloud: DayResult[],
): { merged: History; toUpload: DayResult[] } {
  const merged: History = {};
  for (const r of cloud) merged[r.dateKey] = r;
  const toUpload: DayResult[] = [];
  for (const r of Object.values(local)) {
    if (merged[r.dateKey] || !isSane(r)) continue;
    merged[r.dateKey] = r;
    toUpload.push(r);
  }
  return { merged, toUpload };
}

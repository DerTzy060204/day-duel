import { describe, expect, it } from 'vitest';
import { computeStats, currentStreak, longestStreak, mergeHistories } from './streakCalculator';
import type { History } from './streakCalculator';
import { compareResults, sortAndRank, formatResultLabel } from './ranking';
import { formatClock, formatCountdown, addDays, daysBetween } from './dates';
import { createRng } from './seedRng';
import type { DayResult } from '../types';

function res(dateKey: string, solved = true, attempts = 3, timeMs = 40_000, usedHint = false): DayResult {
  return { dateKey, puzzleNumber: 1, solved, attempts: solved ? attempts : 6, timeMs, usedHint, words: [] };
}
const hist = (...rs: DayResult[]): History => Object.fromEntries(rs.map((r) => [r.dateKey, r]));

describe('streak math', () => {
  it('counts consecutive winning days ending today', () => {
    const h = hist(res('2026-12-18'), res('2026-12-19'), res('2026-12-20'));
    expect(currentStreak(h, '2026-12-20')).toBe(3);
  });

  it('keeps yesterday’s streak alive while today is still open', () => {
    const h = hist(res('2026-12-18'), res('2026-12-19'));
    expect(currentStreak(h, '2026-12-20')).toBe(2);
  });

  it('breaks on a skipped day', () => {
    const h = hist(res('2026-12-17'), res('2026-12-19'));
    expect(currentStreak(h, '2026-12-20')).toBe(1);
    expect(currentStreak(hist(res('2026-12-17')), '2026-12-20')).toBe(0);
  });

  it('resets to zero after a loss today', () => {
    const h = hist(res('2026-12-19'), res('2026-12-20', false));
    expect(currentStreak(h, '2026-12-20')).toBe(0);
  });

  it('finds the longest run', () => {
    const h = hist(
      res('2026-12-01'),
      res('2026-12-02'),
      res('2026-12-03'),
      res('2026-12-05'),
      res('2026-12-06', false),
      res('2026-12-07'),
    );
    expect(longestStreak(h)).toBe(3);
  });

  it('works across month and year boundaries', () => {
    const h = hist(res('2026-12-30'), res('2026-12-31'), res('2027-01-01'));
    expect(currentStreak(h, '2027-01-01')).toBe(3);
  });

  it('computes win %, distribution and average time', () => {
    const h = hist(res('2026-12-18', true, 2, 30_000), res('2026-12-19', true, 4, 90_000), res('2026-12-20', false));
    const s = computeStats(h, '2026-12-20');
    expect(s.played).toBe(3);
    expect(s.wins).toBe(2);
    expect(s.winPct).toBe(67);
    expect(s.distribution).toEqual([0, 1, 0, 1, 0, 0]);
    expect(s.avgSolveMs).toBe(60_000);
  });

  it('never lets the best streak fall below a higher cloud record', () => {
    const s = computeStats(hist(res('2026-12-20')), '2026-12-20', 12);
    expect(s.maxStreak).toBe(12);
    expect(s.currentStreak).toBe(1);
  });
});

describe('guest → account merge', () => {
  it('uploads local-only days and keeps cloud results untouched', () => {
    const local = hist(res('2026-12-19', true, 5), res('2026-12-20', true, 3));
    const cloud = [res('2026-12-19', true, 2)];
    const { merged, toUpload } = mergeHistories(local, cloud);
    expect(merged['2026-12-19'].attempts).toBe(2); // cloud wins
    expect(toUpload.map((r) => r.dateKey)).toEqual(['2026-12-20']);
    expect(Object.keys(merged)).toHaveLength(2);
  });

  it('skips corrupt local rows', () => {
    const bad = { ...res('2026-12-20'), attempts: 9 };
    const { toUpload } = mergeHistories(hist(bad), []);
    expect(toUpload).toHaveLength(0);
  });

  it('merges streak history from both sides', () => {
    const local = hist(res('2026-12-20'));
    const cloud = [res('2026-12-18'), res('2026-12-19')];
    const { merged } = mergeHistories(local, cloud);
    expect(currentStreak(merged, '2026-12-20')).toBe(3);
  });
});

describe('leaderboard ranking', () => {
  const base = { solved: true, attempts: 3, timeMs: 50_000, usedHint: false };

  it('orders solved → guesses → time → hint', () => {
    expect(compareResults(base, { ...base, solved: false, attempts: 6 })).toBeLessThan(0);
    expect(compareResults({ ...base, attempts: 2 }, base)).toBeLessThan(0);
    expect(compareResults({ ...base, timeMs: 40_000 }, base)).toBeLessThan(0);
    expect(compareResults(base, { ...base, usedHint: true })).toBeLessThan(0);
    expect(compareResults(base, { ...base })).toBe(0);
  });

  it('assigns shared ranks to exact ties', () => {
    const row = (id: string, r: Partial<typeof base>) => ({
      userId: id,
      displayName: id,
      avatarUrl: null,
      ...base,
      ...r,
    });
    const ranked = sortAndRank([row('c', { attempts: 4 }), row('a', {}), row('b', {})]);
    expect(ranked.map((r) => [r.userId, r.rank])).toEqual([
      ['a', 1],
      ['b', 1],
      ['c', 3],
    ]);
  });

  it('formats labels', () => {
    expect(formatResultLabel({ solved: true, attempts: 3 })).toBe('3/6');
    expect(formatResultLabel({ solved: false, attempts: 6 })).toBe('X');
  });
});

describe('dates and rng', () => {
  it('formats clocks', () => {
    expect(formatClock(42_000)).toBe('0:42');
    expect(formatClock(75_000)).toBe('1:15');
    expect(formatCountdown(3_661_000)).toBe('01:01:01');
  });

  it('does date arithmetic in UTC', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-01-01', '2026-12-20')).toBe(353);
  });

  it('seeded rng is repeatable', () => {
    const a = createRng('seed');
    const b = createRng('seed');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

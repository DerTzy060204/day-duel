/** UTC date helpers. All puzzle days are keyed by UTC date `YYYY-MM-DD`. */

/** Puzzle #1 is published on this UTC date. */
export const EPOCH_KEY = '2026-01-01';
const DAY_MS = 86_400_000;

export function utcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function keyToUtcMs(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  return utcDateKey(new Date(keyToUtcMs(key) + n * DAY_MS));
}

/** Whole days from key `a` to key `b` (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((keyToUtcMs(b) - keyToUtcMs(a)) / DAY_MS);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return utcDateKey(new Date(keyToUtcMs(key))) === key;
}

export function msUntilNextUtcDay(nowMs: number = Date.now()): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - nowMs;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** mm:ss (minutes may exceed 59). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${pad(total % 60)}`;
}

/** hh:mm:ss countdown. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function prettyDate(key: string): string {
  return new Date(keyToUtcMs(key)).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

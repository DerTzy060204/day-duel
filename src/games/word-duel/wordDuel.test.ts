import { describe, expect, it } from 'vitest';
import { evaluateGuess, keyboardStates } from './evaluate';
import { getDailyAnswer, getPuzzleNumber, getScramble } from './daily';
import { TARGET_WORDS } from './targetWords';
import { EXTRA_WORDS } from './extraWords';
import { isValidGuess } from './dictionary';
import { wordDuelEngine } from './engine';
import { addDays } from '../../lib/dates';

const C = 'correct';
const P = 'present';
const A = 'absent';

describe('evaluateGuess — duplicate letters', () => {
  it('marks an exact match all green', () => {
    expect(evaluateGuess('crane', 'crane')).toEqual([C, C, C, C, C]);
  });

  it('only marks as many yellows as there are unmatched copies (speed vs abide)', () => {
    expect(evaluateGuess('speed', 'abide')).toEqual([A, A, P, A, P]);
  });

  it('gives green priority over yellow for repeated guess letters (allee vs apple)', () => {
    expect(evaluateGuess('allee', 'apple')).toEqual([C, P, A, A, C]);
  });

  it('handles two copies in the answer with one in the right spot (robot vs floor)', () => {
    expect(evaluateGuess('robot', 'floor')).toEqual([P, P, A, C, A]);
  });

  it('marks fully absent words grey', () => {
    expect(evaluateGuess('qqqqq', 'apple')).toEqual([A, A, A, A, A]);
  });

  it('is case-insensitive', () => {
    expect(evaluateGuess('CRANE', 'crane')).toEqual([C, C, C, C, C]);
  });
});

describe('keyboardStates', () => {
  it('keeps the highest-priority state per letter', () => {
    const guesses = ['speed', 'abide'];
    const feedback = [evaluateGuess('speed', 'abide'), evaluateGuess('abide', 'abide')];
    const keys = keyboardStates(guesses, feedback);
    expect(keys.e).toBe('correct'); // present in row 1, correct in row 2
    expect(keys.s).toBe('absent');
    expect(keys.d).toBe('correct');
  });

  it('never downgrades a green key', () => {
    const keys = keyboardStates(['crane', 'nacre'], [
      evaluateGuess('crane', 'crane'),
      evaluateGuess('nacre', 'crane'),
    ]);
    expect(keys.c).toBe('correct');
  });
});

describe('word lists', () => {
  it('has at least 200 unique, lowercase 5-letter target words', () => {
    expect(TARGET_WORDS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(TARGET_WORDS).size).toBe(TARGET_WORDS.length);
    for (const w of TARGET_WORDS) expect(w).toMatch(/^[a-z]{5}$/);
  });

  it('accepts every target plus a broader dictionary', () => {
    for (const w of TARGET_WORDS) expect(isValidGuess(w)).toBe(true);
    expect(EXTRA_WORDS.length).toBeGreaterThan(300);
    expect(isValidGuess('zzzzz')).toBe(false);
  });
});

describe('daily puzzle determinism', () => {
  it('returns the same answer for the same UTC date', () => {
    expect(getDailyAnswer('2026-12-20')).toBe(getDailyAnswer('2026-12-20'));
  });

  it('never repeats within one full cycle of the target list', () => {
    const seen = new Set<string>();
    for (let i = 0; i < TARGET_WORDS.length; i++) seen.add(getDailyAnswer(addDays('2026-01-01', i)));
    expect(seen.size).toBe(TARGET_WORDS.length);
  });

  it('always returns a valid target word, including for dates before the epoch', () => {
    for (const key of ['2025-06-01', '2026-01-01', '2027-03-15', '2030-12-31']) {
      expect(TARGET_WORDS).toContain(getDailyAnswer(key));
    }
  });

  it('numbers puzzles from the epoch', () => {
    expect(getPuzzleNumber('2026-01-01')).toBe(1);
    expect(getPuzzleNumber('2026-01-10')).toBe(10);
  });

  it('scramble is an anagram of the answer but not the answer itself', () => {
    for (let i = 0; i < 60; i++) {
      const key = addDays('2026-01-01', i);
      const answer = getDailyAnswer(key);
      const scramble = getScramble(key);
      expect(scramble).not.toBe(answer);
      expect(scramble.split('').sort().join('')).toBe(answer.split('').sort().join(''));
    }
  });
});

describe('engine', () => {
  it('validates guesses', () => {
    expect(wordDuelEngine.validateGuess('abc')).toEqual({ ok: false, reason: 'too-short' });
    expect(wordDuelEngine.validateGuess('zzzzz')).toEqual({ ok: false, reason: 'not-in-list' });
    expect(wordDuelEngine.validateGuess('crane')).toEqual({ ok: true });
  });
});

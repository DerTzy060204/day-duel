/** Mode-agnostic data shared by auth, streaks, leaderboards and sharing. */

export interface DayResult {
  /** UTC date key, YYYY-MM-DD */
  dateKey: string;
  puzzleNumber: number;
  solved: boolean;
  /** Number of guesses used (1-6). Failed rounds always use all attempts. */
  attempts: number;
  /** Total active solve time in milliseconds. */
  timeMs: number;
  usedHint: boolean;
  /** The guessed words in order (kept so a board can be restored cross-device). */
  words: string[];
}

export interface AuthUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CloudProfile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  currentStreak: number;
  longestStreak: number;
}

/** The subset of a result that is public on leaderboards. */
export interface RankableResult {
  solved: boolean;
  attempts: number;
  timeMs: number;
  usedHint: boolean;
}

export interface LeaderboardRow extends RankableResult {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  rank: number;
  /** True for the current player's own (possibly unsaved guest) row. */
  isGuestPreview?: boolean;
}

export interface ChallengeInfo {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  /** The challenger's result for the challenge date, or null if they have none. */
  result: RankableResult | null;
}

export interface Stats {
  played: number;
  wins: number;
  winPct: number;
  currentStreak: number;
  maxStreak: number;
  avgSolveMs: number | null;
  /** Index 0 = solved in 1 guess … index 5 = solved in 6. */
  distribution: number[];
}

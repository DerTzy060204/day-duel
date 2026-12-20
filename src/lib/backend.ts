import type { AuthUser, ChallengeInfo, CloudProfile, DayResult, LeaderboardRow } from '../types';
import { isDemoMode } from './supabaseClient';
import { demoBackend } from './demoBackend';
import { supabaseBackend } from './supabaseBackend';

export type LeaderboardScope = 'friends' | 'everyone';

/** Everything the app needs from "the cloud". Two implementations: Supabase and local Demo Mode. */
export interface Backend {
  readonly mode: 'supabase' | 'demo';
  getSession(): Promise<AuthUser | null>;
  /** Subscribe to sign-in / sign-out. Returns an unsubscribe function. */
  onAuthChange(cb: (user: AuthUser | null) => void): () => void;
  /** `demoName` is only used by Demo Mode, which simulates the Facebook flow locally. */
  signInWithFacebook(opts?: { demoName?: string }): Promise<void>;
  signOut(): Promise<void>;

  fetchProfile(userId: string): Promise<CloudProfile | null>;
  upsertProfile(profile: CloudProfile): Promise<void>;
  fetchResults(userId: string): Promise<DayResult[]>;
  /** Insert-only: a day that already exists for this user is never overwritten. */
  insertResultsIfAbsent(userId: string, results: DayResult[]): Promise<void>;

  /** Rows are returned unranked; callers sort/rank with `sortAndRank`. */
  fetchLeaderboard(dateKey: string, scope: LeaderboardScope, userId: string | null): Promise<Omit<LeaderboardRow, 'rank'>[]>;
  fetchChallenge(challengerId: string, dateKey: string): Promise<ChallengeInfo | null>;
  /** Mutual friend link between the signed-in user and `friendId`. */
  connectDuel(friendId: string): Promise<void>;
}

export const backend: Backend = isDemoMode ? demoBackend : supabaseBackend;
export const isDemo = backend.mode === 'demo';

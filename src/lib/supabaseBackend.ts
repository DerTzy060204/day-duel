import type { Session } from '@supabase/supabase-js';
import type { Backend, LeaderboardScope } from './backend';
import type { AuthUser, ChallengeInfo, CloudProfile, DayResult, LeaderboardRow } from '../types';
import { supabase } from './supabaseClient';

function client() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

function toAuthUser(session: Session | null): AuthUser | null {
  const user = session?.user;
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: user.id,
    displayName: str(meta.full_name) ?? str(meta.name) ?? str(meta.user_name) ?? 'Player',
    avatarUrl: str(meta.avatar_url) ?? str(meta.picture),
  };
}

interface ResultRow {
  puzzle_date: string;
  puzzle_number: number;
  solved: boolean;
  attempts: number;
  solve_time_ms: number;
  used_hint: boolean;
  guess_words: string[] | null;
}

interface LeaderboardDbRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  solved: boolean;
  attempts: number;
  solve_time_ms: number;
  used_hint: boolean;
}

export const supabaseBackend: Backend = {
  mode: 'supabase',

  async getSession() {
    const { data } = await client().auth.getSession();
    return toAuthUser(data.session);
  },

  onAuthChange(cb) {
    const { data } = client().auth.onAuthStateChange((_event, session) => {
      cb(toAuthUser(session));
    });
    return () => data.subscription.unsubscribe();
  },

  async signInWithFacebook() {
    const { error } = await client().auth.signInWithOAuth({
      provider: 'facebook',
      options: {
        // strip ?challenge=… so the OAuth round-trip lands on a clean URL
        // (the pending challenge is kept in localStorage instead)
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });
    if (error) throw error;
  },

  async signOut() {
    const { error } = await client().auth.signOut();
    if (error) throw error;
  },

  async fetchProfile(userId) {
    const { data, error } = await client()
      .from('profiles')
      .select('id, display_name, avatar_url, current_streak, longest_streak')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      id: data.id as string,
      displayName: data.display_name as string,
      avatarUrl: (data.avatar_url as string | null) ?? null,
      currentStreak: data.current_streak as number,
      longestStreak: data.longest_streak as number,
    };
  },

  async upsertProfile(profile: CloudProfile) {
    const { error } = await client().from('profiles').upsert(
      {
        id: profile.id,
        display_name: profile.displayName,
        avatar_url: profile.avatarUrl,
        current_streak: profile.currentStreak,
        // the DB trigger keeps greatest(old, new), so this can never lower a stored record
        longest_streak: profile.longestStreak,
      },
      { onConflict: 'id' },
    );
    if (error) throw error;
  },

  async fetchResults(userId) {
    const { data, error } = await client()
      .from('daily_results')
      .select('puzzle_date, puzzle_number, solved, attempts, solve_time_ms, used_hint, guess_words')
      .eq('user_id', userId);
    if (error) throw error;
    return ((data ?? []) as ResultRow[]).map((r) => ({
      dateKey: r.puzzle_date,
      puzzleNumber: r.puzzle_number,
      solved: r.solved,
      attempts: r.attempts,
      timeMs: r.solve_time_ms,
      usedHint: r.used_hint,
      words: r.guess_words ?? [],
    }));
  },

  async insertResultsIfAbsent(userId, results: DayResult[]) {
    if (!results.length) return;
    const rows = results.map((r) => ({
      user_id: userId,
      puzzle_date: r.dateKey,
      puzzle_number: r.puzzleNumber,
      solved: r.solved,
      attempts: r.attempts,
      solve_time_ms: Math.round(r.timeMs),
      used_hint: r.usedHint,
      guess_words: r.words,
    }));
    // ON CONFLICT DO NOTHING — the table is write-once per (user, date)
    const { error } = await client()
      .from('daily_results')
      .upsert(rows, { onConflict: 'user_id,puzzle_date', ignoreDuplicates: true });
    if (error) throw error;
  },

  async fetchLeaderboard(dateKey, scope: LeaderboardScope) {
    const { data, error } = await client().rpc('get_daily_leaderboard', {
      p_date: dateKey,
      p_friends_only: scope === 'friends',
      p_limit: 100,
    });
    if (error) throw error;
    return ((data ?? []) as LeaderboardDbRow[]).map(
      (r): Omit<LeaderboardRow, 'rank'> => ({
        userId: r.user_id,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
        solved: r.solved,
        attempts: r.attempts,
        timeMs: r.solve_time_ms,
        usedHint: r.used_hint,
      }),
    );
  },

  async fetchChallenge(challengerId, dateKey): Promise<ChallengeInfo | null> {
    const { data, error } = await client().rpc('get_challenge', {
      p_user: challengerId,
      p_date: dateKey,
    });
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as
      | (LeaderboardDbRow & { has_result: boolean })
      | undefined;
    if (!row) return null;
    return {
      userId: row.user_id,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      result: row.has_result
        ? { solved: row.solved, attempts: row.attempts, timeMs: row.solve_time_ms, usedHint: row.used_hint }
        : null,
    };
  },

  async connectDuel(friendId) {
    const { error } = await client().rpc('connect_duel', { friend: friendId });
    if (error) throw error;
  },
};

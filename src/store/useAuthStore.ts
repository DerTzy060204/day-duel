import { create } from 'zustand';
import { backend } from '../lib/backend';
import { computeStats, mergeHistories } from '../lib/streakCalculator';
import { utcDateKey } from '../lib/dates';
import type { AuthUser, DayResult } from '../types';
import { useGameStore } from './useGameStore';
import { useChallengeStore } from './useChallengeStore';
import { useUiStore } from './useUiStore';

interface AuthState {
  user: AuthUser | null;
  initializing: boolean;
  /** True while a guest → account merge / sync is running. */
  syncing: boolean;
  signingIn: boolean;
  mode: 'supabase' | 'demo';
  /** Date key of the last result we know is stored in the cloud. */
  lastPushedKey: string | null;

  init: () => Promise<void>;
  signIn: (opts?: { demoName?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  /** Upload a finished round for the signed-in user (insert-only) and refresh their profile streaks. */
  pushResult: (result: DayResult) => Promise<void>;
}

let initStarted = false;
let mergedForUser: string | null = null;

async function syncProfile(user: AuthUser, cloudLongest: number): Promise<void> {
  const g = useGameStore.getState();
  const stats = computeStats(g.history, utcDateKey(), Math.max(g.bestStreakFloor, cloudLongest));
  await backend.upsertProfile({
    id: user.id,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    currentStreak: stats.currentStreak,
    longestStreak: stats.maxStreak,
  });
  useGameStore.setState({ bestStreakFloor: stats.maxStreak });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  initializing: true,
  syncing: false,
  signingIn: false,
  mode: backend.mode,
  lastPushedKey: null,

  init: async () => {
    if (initStarted) return;
    initStarted = true;

    backend.onAuthChange((next) => {
      const current = get().user;
      if (next && next.id !== current?.id) {
        // defer: Supabase forbids awaiting its own calls inside the auth callback
        setTimeout(() => void handleSignedIn(next), 0);
      } else if (!next && current) {
        handleSignedOut();
      }
    });

    try {
      const session = await backend.getSession();
      if (session) await handleSignedIn(session);
    } catch {
      /* stay a guest */
    } finally {
      set({ initializing: false });
    }
  },

  signIn: async (opts) => {
    set({ signingIn: true });
    try {
      await backend.signInWithFacebook(opts);
      // Supabase: the browser is now redirecting to Facebook.
      // Demo: onAuthChange fires and handleSignedIn runs.
    } catch (err) {
      useUiStore.getState().toast(err instanceof Error ? err.message : 'Facebook login failed', 'error', 3200);
    } finally {
      set({ signingIn: false });
    }
  },

  signOut: async () => {
    try {
      await backend.signOut();
    } catch {
      useUiStore.getState().toast('Could not sign out', 'error');
      return;
    }
    // onAuthChange handles the rest (Supabase) — make sure demo mode is covered too
    if (get().user) handleSignedOut();
  },

  pushResult: async (result) => {
    const user = get().user;
    if (!user || get().lastPushedKey === result.dateKey) return;
    try {
      await backend.insertResultsIfAbsent(user.id, [result]);
      await syncProfile(user, 0);
      set({ lastPushedKey: result.dateKey });
    } catch {
      useUiStore.getState().toast('Could not save your result — will retry', 'error', 2600);
    }
  },
}));

async function handleSignedIn(user: AuthUser): Promise<void> {
  if (mergedForUser === user.id && useAuthStore.getState().user?.id === user.id) return;
  mergedForUser = user.id;
  useAuthStore.setState({ user, syncing: true });
  const ui = useUiStore.getState();

  try {
    const [cloudResults, profile] = await Promise.all([backend.fetchResults(user.id), backend.fetchProfile(user.id)]);
    const game = useGameStore.getState();

    // Guest → account merge: the cloud wins for any day it already has; local-only days are uploaded.
    const { merged, toUpload } = mergeHistories(game.history, cloudResults);
    await backend.insertResultsIfAbsent(user.id, toUpload);

    const cloudLongest = profile?.longestStreak ?? 0;
    useGameStore.getState().replaceHistory(merged, Math.max(game.bestStreakFloor, cloudLongest));
    useGameStore.getState().adoptTodayFromHistory();
    await syncProfile(user, cloudLongest);

    const today = utcDateKey();
    if (merged[today]) useAuthStore.setState({ lastPushedKey: today });

    await useChallengeStore.getState().connect(user);

    if (toUpload.length > 0 || cloudResults.length > 0) {
      ui.toast(`Signed in as ${user.displayName} — progress synced`, 'success', 2400);
    } else {
      ui.toast(`Welcome, ${user.displayName}!`, 'success', 2000);
    }
  } catch (err) {
    ui.toast(err instanceof Error ? `Sync failed: ${err.message}` : 'Sync failed', 'error', 3600);
  } finally {
    useAuthStore.setState({ syncing: false });
  }
}

function handleSignedOut(): void {
  mergedForUser = null;
  // Stats now live in the account; clear this device so the next person can't merge them into theirs.
  useGameStore.getState().resetLocalProgress();
  useAuthStore.setState({ user: null, lastPushedKey: null, syncing: false });
  useUiStore.getState().toast('Signed out', 'info');
}

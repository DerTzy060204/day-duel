import type { Backend, LeaderboardScope } from './backend';
import type { AuthUser, ChallengeInfo, CloudProfile, DayResult, LeaderboardRow } from '../types';
import { DEMO_FRIENDS, DEMO_PLAYERS, demoResultFor, findDemoPlayer, makeAvatarDataUrl } from './demoData';

/**
 * Local-only stand-in for Supabase. A tiny "cloud" lives in localStorage so the full
 * guest → login → merge → leaderboard → challenge flow is testable without any setup.
 */
const KEY = 'dayduel:demo-cloud:v1';

interface DemoCloud {
  session: AuthUser | null;
  profiles: Record<string, CloudProfile>;
  results: Record<string, DayResult[]>;
  connections: Record<string, string[]>;
}

const empty = (): DemoCloud => ({ session: null, profiles: {}, results: {}, connections: {} });

function load(): DemoCloud {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty(), ...(JSON.parse(raw) as Partial<DemoCloud>) } : empty();
  } catch {
    return empty();
  }
}

function save(cloud: DemoCloud): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(cloud));
  } catch {
    /* storage unavailable — demo state just won't persist */
  }
}

const listeners = new Set<(user: AuthUser | null) => void>();
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const demoBackend: Backend = {
  mode: 'demo',

  async getSession() {
    return load().session;
  },

  onAuthChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },

  async signInWithFacebook(opts) {
    await wait(350);
    const cloud = load();
    const displayName = opts?.demoName?.trim() || cloud.session?.displayName || 'Demo Player';
    const user: AuthUser = {
      id: 'demo-user',
      displayName,
      avatarUrl: makeAvatarDataUrl(displayName, 'demo-user'),
    };
    cloud.session = user;
    save(cloud);
    listeners.forEach((cb) => cb(user));
  },

  async signOut() {
    const cloud = load();
    cloud.session = null;
    save(cloud);
    listeners.forEach((cb) => cb(null));
  },

  async fetchProfile(userId) {
    return load().profiles[userId] ?? null;
  },

  async upsertProfile(profile) {
    const cloud = load();
    const prev = cloud.profiles[profile.id];
    cloud.profiles[profile.id] = {
      ...profile,
      // mirror the SQL trigger: a stored best streak is never lowered
      longestStreak: Math.max(profile.longestStreak, prev?.longestStreak ?? 0),
    };
    save(cloud);
  },

  async fetchResults(userId) {
    return load().results[userId] ?? [];
  },

  async insertResultsIfAbsent(userId, results) {
    const cloud = load();
    const mine = cloud.results[userId] ?? [];
    const have = new Set(mine.map((r) => r.dateKey));
    for (const r of results) if (!have.has(r.dateKey)) mine.push(r);
    cloud.results[userId] = mine;
    save(cloud);
  },

  async fetchLeaderboard(dateKey, scope: LeaderboardScope, userId) {
    await wait(150);
    const cloud = load();
    const rows: Omit<LeaderboardRow, 'rank'>[] = [];

    const friendIds = new Set<string>(DEMO_FRIENDS.map((f) => f.id));
    if (userId) for (const id of cloud.connections[userId] ?? []) friendIds.add(id);

    for (const player of DEMO_PLAYERS) {
      if (scope === 'friends' && !friendIds.has(player.id)) continue;
      const r = demoResultFor(player, dateKey);
      if (r) rows.push({ userId: player.id, displayName: player.displayName, avatarUrl: player.avatarUrl, ...r });
    }

    // real (local) demo accounts, including the signed-in player
    for (const [uid, results] of Object.entries(cloud.results)) {
      if (scope === 'friends' && uid !== userId && !friendIds.has(uid)) continue;
      const r = results.find((x) => x.dateKey === dateKey);
      const profile = cloud.profiles[uid] ?? (cloud.session?.id === uid ? cloud.session : null);
      if (!r || !profile) continue;
      rows.push({
        userId: uid,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        solved: r.solved,
        attempts: r.attempts,
        timeMs: r.timeMs,
        usedHint: r.usedHint,
      });
    }
    return rows;
  },

  async fetchChallenge(challengerId, dateKey): Promise<ChallengeInfo | null> {
    await wait(100);
    const player = findDemoPlayer(challengerId);
    if (player) {
      return {
        userId: player.id,
        displayName: player.displayName,
        avatarUrl: player.avatarUrl,
        result: demoResultFor(player, dateKey),
      };
    }
    const cloud = load();
    const profile = cloud.profiles[challengerId];
    if (!profile) return null;
    const r = (cloud.results[challengerId] ?? []).find((x) => x.dateKey === dateKey);
    return {
      userId: challengerId,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      result: r ? { solved: r.solved, attempts: r.attempts, timeMs: r.timeMs, usedHint: r.usedHint } : null,
    };
  },

  async connectDuel(friendId) {
    const cloud = load();
    const me = cloud.session?.id;
    if (!me || me === friendId) return;
    const mine = new Set(cloud.connections[me] ?? []);
    mine.add(friendId);
    cloud.connections[me] = [...mine];
    const theirs = new Set(cloud.connections[friendId] ?? []);
    theirs.add(me);
    cloud.connections[friendId] = [...theirs];
    save(cloud);
  },
};

import { create } from 'zustand';
import { backend } from '../lib/backend';
import { isValidDateKey } from '../lib/dates';
import type { AuthUser, ChallengeInfo } from '../types';
import { useUiStore } from './useUiStore';

const STORAGE_KEY = 'dayduel:pending-challenge';

export interface PendingChallenge {
  userId: string;
  dateKey: string;
}

interface ChallengeState {
  pending: PendingChallenge | null;
  /** The date the challenge refers to (kept after the friend link is made, for the banner). */
  dateKey: string | null;
  info: ChallengeInfo | null;
  loading: boolean;
  connected: boolean;
  /** Read `?challenge=<userId>&date=<YYYY-MM-DD>` from the URL (or a saved pending challenge) and load the challenger. */
  init: () => Promise<void>;
  /** After sign-in: add the challenger as a mutual friend. */
  connect: (user: AuthUser) => Promise<void>;
  dismiss: () => void;
}

function readPending(): PendingChallenge | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingChallenge;
    return validate(p.userId, p.dateKey);
  } catch {
    return null;
  }
}

function validate(userId: string | null | undefined, dateKey: string | null | undefined): PendingChallenge | null {
  if (!userId || !/^[0-9A-Za-z_-]{1,64}$/.test(userId)) return null;
  if (!dateKey || !isValidDateKey(dateKey)) return null;
  return { userId, dateKey };
}

function writePending(p: PendingChallenge | null): void {
  try {
    if (p) localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Remove challenge params from the address bar without reloading. */
function stripParams(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('challenge') && !url.searchParams.has('date')) return;
  url.searchParams.delete('challenge');
  url.searchParams.delete('date');
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
}

export const useChallengeStore = create<ChallengeState>((set, get) => ({
  pending: null,
  dateKey: null,
  info: null,
  loading: false,
  connected: false,

  init: async () => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = validate(params.get('challenge'), params.get('date'));
    if (fromUrl) {
      writePending(fromUrl); // survives the Facebook OAuth redirect
      stripParams();
    }
    const pending = fromUrl ?? readPending();
    if (!pending) return;

    set({ pending, dateKey: pending.dateKey, loading: true });
    try {
      const info = await backend.fetchChallenge(pending.userId, pending.dateKey);
      set({ info, loading: false });
    } catch {
      set({ info: null, loading: false });
    }
  },

  connect: async (user) => {
    const { pending, info } = get();
    if (!pending) return;
    if (pending.userId === user.id) {
      // opened their own link
      get().dismiss();
      return;
    }
    try {
      await backend.connectDuel(pending.userId);
      writePending(null);
      set({ connected: true, pending: null });
      useUiStore.getState().toast(`Added ${info?.displayName ?? 'your friend'} to your friends`, 'success', 2600);
    } catch {
      useUiStore.getState().toast('Could not add friend — try again later', 'error');
    }
  },

  dismiss: () => {
    writePending(null);
    set({ pending: null, dateKey: null, info: null, connected: false });
  },
}));

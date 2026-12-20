import { create } from 'zustand';

export type ModalName = 'auth' | 'leaderboard' | 'stats' | 'share' | 'howto' | 'settings';
export type AuthPromptReason = 'header' | 'finish' | 'leaderboard' | 'friends';
export type ToastTone = 'info' | 'error' | 'success';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

interface UiState {
  modal: ModalName | null;
  authReason: AuthPromptReason;
  toasts: Toast[];
  openModal: (name: ModalName, opts?: { authReason?: AuthPromptReason }) => void;
  closeModal: () => void;
  toast: (message: string, tone?: ToastTone, durationMs?: number) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useUiStore = create<UiState>((set, get) => ({
  modal: null,
  authReason: 'header',
  toasts: [],
  openModal: (name, opts) => set({ modal: name, authReason: opts?.authReason ?? 'header' }),
  closeModal: () => set({ modal: null }),
  toast: (message, tone = 'info', durationMs = 1800) => {
    const id = ++toastId;
    // keep the stack short: newest 3 only
    set((s) => ({ toasts: [...s.toasts, { id, message, tone }].slice(-3) }));
    setTimeout(() => get().dismissToast(id), durationMs);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

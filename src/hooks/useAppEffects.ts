import { useEffect, useRef } from 'react';
import { applyTheme } from '../lib/theme';
import { activeEngine } from '../games';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';
import { useAuthStore } from '../store/useAuthStore';
import { requireLogin } from '../lib/supabaseClient';

/** Keeps <html> in sync with the theme + colorblind settings (and the OS theme when set to "system"). */
export function useThemeEffect(): void {
  const settings = useGameStore((s) => s.settings);
  useEffect(() => {
    applyTheme(settings);
    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(settings);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [settings]);
}

/** Physical keyboard support. Ignored while a modal is open or when focus is in a text field. */
export function usePhysicalKeyboard(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (useUiStore.getState().modal) return;
      // login wall: no typing into the hidden board before sign-in
      if (requireLogin && !useAuthStore.getState().user) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;

      const game = useGameStore.getState();
      if (e.key === 'Enter') {
        // let a focused button/link handle its own Enter
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        game.submitGuess();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        game.deleteLetter();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        game.typeLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/**
 * Solve-timer lifecycle: pause while the tab is hidden, resume when visible, and checkpoint
 * regularly (and on page hide) so elapsed time survives reloads.
 */
export function useTimerLifecycle(): void {
  useEffect(() => {
    const store = useGameStore.getState;
    const sync = () => (document.hidden ? store().pauseTimer() : store().resumeTimer());
    sync(); // resume after a page reload if a round is mid-flight
    document.addEventListener('visibilitychange', sync);
    const bank = () => store().pauseTimer();
    window.addEventListener('pagehide', bank);
    const id = setInterval(() => store().checkpointTimer(), 5000);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', bank);
      clearInterval(id);
    };
  }, []);
}

/** Rolls the board over to the new puzzle when UTC midnight passes while the app is open. */
export function useDayRollover(): void {
  useEffect(() => {
    const id = setInterval(() => {
      if (useGameStore.getState().syncDay()) {
        useUiStore.getState().closeModal();
        useUiStore.getState().toast('A new puzzle is live! 🎉', 'success', 3000);
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);
}

const PRAISE = ['Genius', 'Magnificent', 'Impressive', 'Splendid', 'Great', 'Phew!'];

/**
 * Round-end choreography: praise / answer toast → share modal → one-time Facebook prompt for guests,
 * plus pushing the finished result to the cloud for signed-in players.
 */
export function useRoundEndFlow(): void {
  const status = useGameStore((s) => s.status);
  const revealing = useGameStore((s) => s.revealing);
  const attempts = useGameStore((s) => s.guesses.length);
  const dateKey = useGameStore((s) => s.dateKey);
  const result = useGameStore((s) => s.history[s.dateKey]);
  const modal = useUiStore((s) => s.modal);
  const user = useAuthStore((s) => s.user);
  const lastPushedKey = useAuthStore((s) => s.lastPushedKey);

  const sawReveal = useRef(false);
  const prevModal = useRef(modal);

  // finished by playing on this screen (not restored / adopted) → celebrate and open share card
  useEffect(() => {
    if (revealing) {
      sawReveal.current = true;
      return;
    }
    if (status === 'playing' || !sawReveal.current) return;
    sawReveal.current = false;

    const ui = useUiStore.getState();
    if (status === 'won') ui.toast(PRAISE[Math.min(attempts, 6) - 1], 'success', 1800);
    else ui.toast(activeEngine.getPuzzle(dateKey).answer.toUpperCase(), 'info', 4500);

    const t = setTimeout(() => useUiStore.getState().openModal('share'), status === 'won' ? 1300 : 900);
    return () => clearTimeout(t);
  }, [revealing, status, attempts, dateKey]);

  // after the share card closes, nudge guests once per day toward Facebook login
  useEffect(() => {
    const closedShare = prevModal.current === 'share' && modal === null;
    prevModal.current = modal;
    if (!closedShare || user || status === 'playing') return;
    const game = useGameStore.getState();
    if (game.authPromptedDay === game.dateKey) return;
    game.markAuthPrompted();
    useUiStore.getState().openModal('auth', { authReason: 'finish' });
  }, [modal, user, status]);

  // keep the cloud copy of a signed-in player's finished round up to date
  useEffect(() => {
    if (!user || !result || revealing || lastPushedKey === result.dateKey) return;
    void useAuthStore.getState().pushResult(result);
  }, [user, result, revealing, lastPushedKey]);
}

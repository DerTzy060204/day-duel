import { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Header } from './components/Header';
import { ChallengeBanner } from './components/ChallengeBanner';
import { ResultPanel } from './components/ResultPanel';
import { GameBoard } from './components/board/GameBoard';
import { OnScreenKeyboard } from './components/board/OnScreenKeyboard';
import { LiveTimer } from './components/board/LiveTimer';
import { HintPanel } from './components/board/HintPanel';
import { LoginGate } from './components/LoginGate';
import { Toasts } from './components/common/Toasts';
import { AuthModal } from './components/modals/AuthModal';
import { LeaderboardModal } from './components/modals/LeaderboardModal';
import { StatsModal } from './components/modals/StatsModal';
import { ShareCardModal } from './components/modals/ShareCardModal';
import { HowToPlayModal } from './components/modals/HowToPlayModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { useDayRollover, usePhysicalKeyboard, useRoundEndFlow, useThemeEffect, useTimerLifecycle } from './hooks/useAppEffects';
import { useGameStore } from './store/useGameStore';
import { useUiStore, type ModalName } from './store/useUiStore';
import { useAuthStore } from './store/useAuthStore';
import { useChallengeStore } from './store/useChallengeStore';
import { isDemo } from './lib/backend';
import { consumeFacebookVisit, requireLogin } from './lib/supabaseClient';

const MODALS: Record<ModalName, () => JSX.Element | null> = {
  auth: AuthModal,
  leaderboard: LeaderboardModal,
  stats: StatsModal,
  share: ShareCardModal,
  howto: HowToPlayModal,
  settings: SettingsModal,
};

export default function App() {
  useThemeEffect();
  usePhysicalKeyboard();
  useTimerLifecycle();
  useDayRollover();
  useRoundEndFlow();

  const status = useGameStore((s) => s.status);
  const revealing = useGameStore((s) => s.revealing);
  const user = useAuthStore((s) => s.user);
  const initializing = useAuthStore((s) => s.initializing);
  const gated = requireLogin && !user;
  const modal = useUiStore((s) => s.modal);
  const ActiveModal = modal ? MODALS[modal] : null;
  const finished = status !== 'playing';

  // Boot: restore any Supabase / demo session first, then process a ?challenge= link.
  useEffect(() => {
    void useAuthStore
      .getState()
      .init()
      .then(async () => {
        // back from the Facebook link → create the account automatically
        const visit = consumeFacebookVisit();
        if (visit && !useAuthStore.getState().user) await useAuthStore.getState().signIn({ demoName: visit.name });
      })
      .then(() => useChallengeStore.getState().init());

  }, []);

  // first-run tutorial, shown once the player is allowed to see the game
  useEffect(() => {
    if (gated) return;
    const { hasSeenHowTo, markHowToSeen } = useGameStore.getState();
    if (!hasSeenHowTo) {
      useUiStore.getState().openModal('howto');
      markHowToSeen();
    }
  }, [gated]);

  if (gated) {
    return (
      <>
        <LoginGate loading={initializing} />
        <Toasts />
      </>
    );
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] flex-col bg-white dark:bg-slate-900">
      <Header />

      {isDemo && (
        <div className="bg-amber-100 px-3 py-1 text-center text-[11px] font-semibold text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
          Demo Mode — mocked friends &amp; leaderboard, data stays on this device
        </div>
      )}

      <main className="flex flex-1 flex-col items-center gap-3 px-3 pb-3 pl-safe pr-safe pt-2">
        <ChallengeBanner />

        <div className="flex w-full max-w-md items-center justify-between">
          <HintPanel />
          <LiveTimer />
        </div>

        <div className="flex w-full flex-1 items-center justify-center">
          <GameBoard />
        </div>

        {finished && !revealing && <ResultPanel />}
      </main>

      {!finished && (
        <footer className="pb-safe pt-1">
          <OnScreenKeyboard />
        </footer>
      )}

      <Toasts />
      <AnimatePresence>{ActiveModal && <ActiveModal key={modal} />}</AnimatePresence>
    </div>
  );
}

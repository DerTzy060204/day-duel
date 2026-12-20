import { memo } from 'react';
import { BarChart3, CircleHelp, Loader2, Settings, Trophy } from 'lucide-react';
import { Avatar } from './common/Avatar';
import { FacebookIcon } from './common/FacebookIcon';
import { activeEngine } from '../games';
import { useAuthStore } from '../store/useAuthStore';
import { useGameStore } from '../store/useGameStore';
import { useUiStore } from '../store/useUiStore';

const ICON_BTN =
  'rounded-full p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';

function HeaderImpl() {
  const openModal = useUiStore((s) => s.openModal);
  const user = useAuthStore((s) => s.user);
  const syncing = useAuthStore((s) => s.syncing || s.initializing);
  const dateKey = useGameStore((s) => s.dateKey);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 pt-safe backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-14 max-w-xl items-center justify-between px-2 pl-safe pr-safe">
        <div className="flex items-center">
          <button type="button" aria-label="How to play" onClick={() => openModal('howto')} className={ICON_BTN}>
            <CircleHelp className="h-6 w-6" aria-hidden />
          </button>
          <button type="button" aria-label="Settings" onClick={() => openModal('settings')} className={ICON_BTN}>
            <Settings className="h-6 w-6" aria-hidden />
          </button>
        </div>

        <div className="text-center leading-none">
          <h1 className="text-xl font-black tracking-tight">
            Day<span className="text-correct">Duel</span>
          </h1>
          <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            #{activeEngine.getPuzzleNumber(dateKey)} · Word Duel
          </div>
        </div>

        <div className="flex items-center">
          <button type="button" aria-label="Leaderboard" onClick={() => openModal('leaderboard')} className={ICON_BTN}>
            <Trophy className="h-6 w-6" aria-hidden />
          </button>
          <button type="button" aria-label="Stats" onClick={() => openModal('stats')} className={ICON_BTN}>
            <BarChart3 className="h-6 w-6" aria-hidden />
          </button>
          {user ? (
            <button
              type="button"
              aria-label={`Account: ${user.displayName}`}
              onClick={() => openModal('auth')}
              className="relative ml-1 rounded-full p-0.5"
            >
              <Avatar name={user.displayName} src={user.avatarUrl} size={32} />
              {syncing && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-slate-900/50">
                  <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden />
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openModal('auth', { authReason: 'header' })}
              className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#1877F2] px-3 py-1.5 text-sm font-bold text-white"
            >
              <FacebookIcon className="h-4 w-4" />
              <span>Log in</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export const Header = memo(HeaderImpl);

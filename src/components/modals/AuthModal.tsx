import { useEffect, useState } from 'react';
import { Flame, Loader2, ShieldCheck, Trophy, Users } from 'lucide-react';
import { ModalShell } from './ModalShell';
import { Avatar } from '../common/Avatar';
import { FacebookIcon } from '../common/FacebookIcon';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore, type AuthPromptReason } from '../../store/useUiStore';

const HEADLINES: Record<AuthPromptReason, string> = {
  header: 'Save your streak & join the duel',
  finish: 'Nice round! Save it to your name',
  leaderboard: 'Claim your spot on the leaderboard',
  friends: 'Log in to duel your friends',
};

export function AuthModal() {
  const user = useAuthStore((s) => s.user);
  const signingIn = useAuthStore((s) => s.signingIn);
  const syncing = useAuthStore((s) => s.syncing);
  const mode = useAuthStore((s) => s.mode);
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);
  const reason = useUiStore((s) => s.authReason);
  const closeModal = useUiStore((s) => s.closeModal);
  const [demoName, setDemoName] = useState('Demo Player');

  // Close automatically once a guest has signed in.
  const wasGuest = useState(() => !user)[0];
  useEffect(() => {
    if (wasGuest && user && !syncing) closeModal();
  }, [wasGuest, user, syncing, closeModal]);

  if (user) {
    return (
      <ModalShell title="Account" onClose={closeModal}>
        <div className="flex items-center gap-3">
          <Avatar name={user.displayName} src={user.avatarUrl} size={56} />
          <div className="min-w-0">
            <div className="truncate text-lg font-bold">{user.displayName}</div>
            <div className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
              {syncing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
              {syncing ? 'Syncing…' : 'Streaks & results synced'}
            </div>
          </div>
        </div>
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
          Your streaks, stats and today’s result follow you across phone and desktop. Signing out clears this
          device’s local copy — everything stays safe in your account.
        </p>
        <button
          type="button"
          onClick={() => void signOut().then(closeModal)}
          className="mt-5 w-full rounded-xl border border-slate-300 py-3 font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Sign out
        </button>
      </ModalShell>
    );
  }

  return (
    <ModalShell title="Continue with Facebook" onClose={closeModal}>
      <h3 className="text-xl font-extrabold leading-tight">{HEADLINES[reason]}</h3>
      <ul className="mt-4 space-y-3 text-sm">
        <li className="flex gap-3">
          <Flame className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" aria-hidden />
          <span>Sync your current streak, best streak, win % and guess distribution across devices.</span>
        </li>
        <li className="flex gap-3">
          <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden />
          <span>Claim your spot on Today’s Leaderboard with your name and profile photo.</span>
        </li>
        <li className="flex gap-3">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" aria-hidden />
          <span>Duel friends head-to-head with challenge links you can drop in Messenger.</span>
        </li>
      </ul>

      {mode === 'demo' && (
        <div className="mt-5 rounded-xl border border-dashed border-amber-400 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-200">
          <strong>Demo Mode:</strong> Facebook login is simulated locally — no real Facebook account or Supabase
          project is needed.
          <label className="mt-2 block text-xs font-semibold uppercase tracking-wide" htmlFor="demo-name">
            Display name
          </label>
          <input
            id="demo-name"
            value={demoName}
            onChange={(e) => setDemoName(e.target.value)}
            maxLength={30}
            className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-slate-900 dark:border-amber-500/40 dark:bg-slate-900 dark:text-white"
          />
        </div>
      )}

      <button
        type="button"
        disabled={signingIn}
        onClick={() => void signIn({ demoName })}
        className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#1877F2] py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#166fe5] disabled:opacity-70"
      >
        {signingIn ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <FacebookIcon className="h-5 w-5" />}
        Continue with Facebook
      </button>
      <button
        type="button"
        onClick={closeModal}
        className="mt-2 w-full rounded-xl py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        Maybe later — keep playing as guest
      </button>
      <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-500">
        We only use your public name and photo. We never post for you and never see your friends list.
      </p>
    </ModalShell>
  );
}

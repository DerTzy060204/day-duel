import { useState } from 'react';
import { Flame, Loader2, Swords, Trophy } from 'lucide-react';
import { FacebookIcon } from './common/FacebookIcon';
import { Avatar } from './common/Avatar';
import { useAuthStore } from '../store/useAuthStore';
import { useChallengeStore } from '../store/useChallengeStore';
import { customLoginUrl, linkOnlyLogin, markFacebookVisit } from '../lib/supabaseClient';
import { isDemo } from '../lib/backend';

/** Full-screen login wall: the puzzle is hidden until the player signs in with Facebook. */
export function LoginGate({ loading }: { loading: boolean }) {
  const signIn = useAuthStore((s) => s.signIn);
  const signingIn = useAuthStore((s) => s.signingIn);
  const challenge = useChallengeStore((s) => s.info);
  const [demoName, setDemoName] = useState('Demo Player');

  const onLogin = () => {
    if (customLoginUrl) {
      // link-only mode: remember the visit so the account is created automatically when they return
      if (linkOnlyLogin) markFacebookVisit(demoName.trim() || 'Player');
      // hand off to the configured Facebook login link (a pending ?challenge= is already saved locally)
      window.location.assign(customLoginUrl);
      return;
    }
    void signIn({ demoName });
  };

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-800 px-6 py-10 text-white pt-safe pb-safe">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-4 grid w-fit grid-cols-2 gap-1.5" aria-hidden>
          <span className="h-9 w-9 rounded-md bg-correct" />
          <span className="h-9 w-9 rounded-md bg-present" />
          <span className="h-9 w-9 rounded-md bg-absent" />
          <span className="h-9 w-9 rounded-md bg-correct" />
        </div>
        <h1 className="text-4xl font-black tracking-tight">
          Day<span className="text-correct">Duel</span>
        </h1>
        <p className="mt-2 text-slate-300">One word puzzle a day. Same for everyone. Beat your friends.</p>

        {challenge && (
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 text-left">
            <Avatar name={challenge.displayName} src={challenge.avatarUrl} size={40} />
            <div className="text-sm">
              <div className="flex items-center gap-1.5 font-bold">
                <Swords className="h-4 w-4" aria-hidden /> {challenge.displayName} challenged you!
              </div>
              <div className="text-slate-300">Log in to accept the duel.</div>
            </div>
          </div>
        )}

        <ul className="mx-auto mt-6 space-y-2 text-left text-sm text-slate-200">
          <li className="flex items-center gap-2.5"><Flame className="h-4 w-4 shrink-0 text-orange-400" aria-hidden /> Streaks and stats synced across devices</li>
          <li className="flex items-center gap-2.5"><Trophy className="h-4 w-4 shrink-0 text-amber-400" aria-hidden /> Daily leaderboard with your name and photo</li>
          <li className="flex items-center gap-2.5"><Swords className="h-4 w-4 shrink-0 text-blue-400" aria-hidden /> Challenge friends with duel links</li>
        </ul>

        {isDemo && (
          <div className="mt-6 rounded-xl border border-dashed border-amber-400/60 bg-amber-400/10 p-3 text-left text-sm text-amber-100">
            {linkOnlyLogin ? (
              <>
                <strong>Quick start:</strong> you’ll visit Facebook, then your DayDuel account is created
                automatically when you come back.
              </>
            ) : (
              <>
                <strong>Demo Mode:</strong> Facebook login is simulated locally.
              </>
            )}
            <label htmlFor="gate-name" className="mt-2 block text-xs font-semibold uppercase tracking-wide">
              Display name
            </label>
            <input
              id="gate-name"
              value={demoName}
              onChange={(e) => setDemoName(e.target.value)}
              maxLength={30}
              className="mt-1 w-full rounded-lg border border-amber-300/40 bg-slate-900 px-3 py-2 text-white"
            />
          </div>
        )}

        <button
          type="button"
          onClick={onLogin}
          disabled={loading || signingIn}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#1877F2] py-4 text-base font-bold text-white shadow-lg transition hover:bg-[#166fe5] disabled:opacity-70"
        >
          {loading || signingIn ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <FacebookIcon className="h-5 w-5" />}
          {loading ? 'Checking your session…' : 'Continue with Facebook'}
        </button>
        <p className="mt-4 text-xs text-slate-400">
          We only use your public name and photo. We never post for you and never see your friends list.
        </p>
      </div>
    </main>
  );
}

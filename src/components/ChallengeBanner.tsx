import { Swords, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Avatar } from './common/Avatar';
import { useChallengeStore } from '../store/useChallengeStore';
import { selectTodayResult, useGameStore } from '../store/useGameStore';
import { useAuthStore } from '../store/useAuthStore';
import { useUiStore } from '../store/useUiStore';
import { duelOutcome, formatResultLabel } from '../lib/ranking';
import { formatClock, prettyDate } from '../lib/dates';

/** "Beat [Name]'s 3/6 in 0:42" head-to-head banner shown above the board for challenge links. */
export function ChallengeBanner() {
  const info = useChallengeStore((s) => s.info);
  const pending = useChallengeStore((s) => s.pending);
  const challengeDate = useChallengeStore((s) => s.dateKey);
  const connected = useChallengeStore((s) => s.connected);
  const loading = useChallengeStore((s) => s.loading);
  const dismiss = useChallengeStore((s) => s.dismiss);
  const user = useAuthStore((s) => s.user);
  const openModal = useUiStore((s) => s.openModal);
  const dateKey = useGameStore((s) => s.dateKey);
  const mine = useGameStore(selectTodayResult);
  const revealing = useGameStore((s) => s.revealing);

  const visible = !loading && (info !== null || pending !== null);
  if (!visible) return null;

  const name = info?.displayName ?? 'A friend';
  const theirs = info?.result ?? null;
  const sameDay = challengeDate === dateKey;

  let headline: string;
  let detail: string | null = null;
  let tone = 'bg-blue-50 border-blue-200 text-blue-950 dark:bg-blue-500/10 dark:border-blue-500/30 dark:text-blue-100';

  if (theirs && sameDay) {
    const theirLabel = theirs.solved ? `${formatResultLabel(theirs)} in ${formatClock(theirs.timeMs)}` : 'a miss';
    if (mine && !revealing) {
      const outcome = duelOutcome(mine, theirs);
      headline =
        outcome === 'win' ? `You beat ${name}! 🎉` : outcome === 'loss' ? `${name} wins this duel` : `It’s a tie with ${name}!`;
      detail = `You: ${mine.solved ? `${formatResultLabel(mine)} in ${formatClock(mine.timeMs)}` : 'a miss'} · ${name}: ${theirLabel}`;
      tone =
        outcome === 'win'
          ? 'bg-emerald-50 border-emerald-200 text-emerald-950 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-100'
          : outcome === 'loss'
            ? 'bg-rose-50 border-rose-200 text-rose-950 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-100'
            : tone;
    } else if (theirs.solved) {
      headline = `Beat ${name}’s ${formatResultLabel(theirs)} in ${formatClock(theirs.timeMs)}`;
    } else {
      headline = `${name} missed today’s word — can you solve it?`;
    }
  } else if (theirs) {
    headline = `${name} challenged you`;
    detail = `They ${theirs.solved ? `solved ${prettyDate(challengeDate ?? dateKey)} in ${formatResultLabel(theirs)}` : 'missed that day'}. Play today’s puzzle to start your own duel.`;
  } else {
    headline = `${name} invited you to DayDuel`;
    detail = 'Play today’s puzzle and compete on the leaderboard.';
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className={`mx-auto mt-2 flex w-full max-w-md items-center gap-3 rounded-xl border px-3 py-2.5 ${tone}`}
        role="region"
        aria-label="Duel challenge"
      >
        {info ? <Avatar name={info.displayName} src={info.avatarUrl} size={36} /> : <Swords className="h-6 w-6 shrink-0" aria-hidden />}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-extrabold leading-tight">
            <Swords className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">{headline}</span>
          </div>
          {detail && <div className="mt-0.5 text-xs opacity-80">{detail}</div>}
          {!user && (
            <button
              type="button"
              onClick={() => openModal('auth', { authReason: 'friends' })}
              className="mt-1 text-xs font-bold underline underline-offset-2"
            >
              Log in to add {name} as a friend
            </button>
          )}
          {connected && <div className="mt-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">✓ You’re friends now</div>}
        </div>
        <button type="button" onClick={dismiss} aria-label="Dismiss challenge" className="rounded-full p-1 opacity-70 hover:opacity-100">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </motion.div>
    </AnimatePresence>
  );
}

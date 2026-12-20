import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Lightbulb, Loader2, RefreshCw, Users } from 'lucide-react';
import { ModalShell } from './ModalShell';
import { Avatar } from '../common/Avatar';
import { FacebookIcon } from '../common/FacebookIcon';
import { backend, isDemo, type LeaderboardScope } from '../../lib/backend';
import { formatClock, prettyDate } from '../../lib/dates';
import { formatResultLabel, sortAndRank } from '../../lib/ranking';
import { copyText } from '../../lib/clipboard';
import { buildDuelUrl } from '../../lib/shareText';
import type { LeaderboardRow } from '../../types';
import { selectTodayResult, useGameStore } from '../../store/useGameStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';

const TABS: { id: LeaderboardScope; label: string }[] = [
  { id: 'friends', label: 'Friends' },
  { id: 'everyone', label: 'Everyone' },
];

const GRID = 'grid grid-cols-[2rem_1fr_2.75rem_3.25rem_3.25rem] items-center gap-2';

export function LeaderboardModal() {
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useUiStore((s) => s.toast);
  const user = useAuthStore((s) => s.user);
  const dateKey = useGameStore((s) => s.dateKey);
  const today = useGameStore(selectTodayResult);

  const [scope, setScope] = useState<LeaderboardScope>('everyone');
  const [rows, setRows] = useState<Omit<LeaderboardRow, 'rank'>[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setRows(null);
    setError(false);
    try {
      setRows(await backend.fetchLeaderboard(dateKey, scope, user?.id ?? null));
    } catch {
      setError(true);
    }
  }, [dateKey, scope, user?.id]);

  useEffect(() => {
    void load();
  }, [load, today?.attempts, today?.solved]);

  const ranked = useMemo(() => {
    if (!rows) return null;
    const all = rows.slice();
    // Make sure the player's own finished round is always visible, even before the cloud copy lands.
    const mineId = user?.id ?? 'guest';
    if (today && !all.some((r) => r.userId === mineId)) {
      if (scope === 'everyone' || user) {
        all.push({
          userId: mineId,
          displayName: user?.displayName ?? 'You (guest)',
          avatarUrl: user?.avatarUrl ?? null,
          solved: today.solved,
          attempts: today.attempts,
          timeMs: today.timeMs,
          usedHint: today.usedHint,
          isGuestPreview: !user,
        });
      }
    }
    return sortAndRank(all);
  }, [rows, today, user, scope]);

  const mineId = user?.id ?? 'guest';
  const guestOnFriends = scope === 'friends' && !user;

  const copyInvite = async () => {
    const ok = await copyText(buildDuelUrl(user?.id ?? null, dateKey));
    toast(ok ? 'Duel link copied — send it to a friend!' : 'Could not copy link', ok ? 'success' : 'error');
  };

  return (
    <ModalShell title="Today’s Leaderboard" onClose={closeModal}>
      <p className="-mt-1 mb-3 text-sm text-slate-500 dark:text-slate-400">
        Puzzle of {prettyDate(dateKey)} (UTC)
        {isDemo && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">Demo data</span>}
      </p>

      <div role="tablist" aria-label="Leaderboard scope" className="mb-4 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={scope === t.id}
            onClick={() => setScope(t.id)}
            className={`rounded-lg py-2 text-sm font-bold transition ${
              scope === t.id ? 'bg-white shadow dark:bg-slate-700' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {guestOnFriends ? (
        <div className="rounded-xl bg-slate-50 p-5 text-center dark:bg-slate-800/60">
          <Users className="mx-auto h-8 w-8 text-blue-500" aria-hidden />
          <p className="mt-2 font-semibold">Your Friends tab unlocks when you log in</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Duel friends with challenge links and see how you stack up every day.
          </p>
          <button
            type="button"
            onClick={() => openModal('auth', { authReason: 'friends' })}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1877F2] px-4 py-2.5 text-sm font-bold text-white"
          >
            <FacebookIcon className="h-4 w-4" /> Continue with Facebook
          </button>
        </div>
      ) : ranked === null && !error ? (
        <div className="flex justify-center py-10 text-slate-400" role="status" aria-label="Loading leaderboard">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="py-8 text-center">
          <p className="text-sm text-slate-500">Couldn’t load the leaderboard.</p>
          <button type="button" onClick={() => void load()} className="mt-3 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold dark:border-slate-700">
            <RefreshCw className="h-4 w-4" aria-hidden /> Retry
          </button>
        </div>
      ) : ranked && ranked.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          {scope === 'friends' ? 'None of your friends have played today yet.' : 'No one has finished today’s puzzle yet — be the first!'}
        </p>
      ) : (
        <div role="table" aria-label={`${scope === 'friends' ? 'Friends' : 'Everyone'} leaderboard`}>
          <div role="row" className={`${GRID} px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400`}>
            <span role="columnheader">#</span>
            <span role="columnheader">Player</span>
            <span role="columnheader" className="text-center">Result</span>
            <span role="columnheader" className="text-right">Time</span>
            <span role="columnheader" className="text-center">Hint</span>
          </div>
          <ol className="space-y-1">
            {ranked?.map((r) => {
              const mine = r.userId === mineId;
              return (
                <li
                  key={r.userId}
                  role="row"
                  aria-current={mine ? 'true' : undefined}
                  className={`${GRID} rounded-lg px-2 py-2 text-sm ${
                    mine
                      ? 'bg-blue-50 ring-2 ring-blue-500 dark:bg-blue-500/10'
                      : 'odd:bg-slate-50 dark:odd:bg-slate-800/40'
                  }`}
                >
                  <span
                    role="cell"
                    className={`text-center font-extrabold tabular-nums ${
                      r.rank === 1 ? 'text-amber-500' : r.rank === 2 ? 'text-slate-400' : r.rank === 3 ? 'text-orange-600' : 'text-slate-500'
                    }`}
                  >
                    {r.rank}
                  </span>
                  <span role="cell" className="flex min-w-0 items-center gap-2">
                    <Avatar name={r.displayName} src={r.avatarUrl} size={28} />
                    <span className="min-w-0">
                      <span className={`block truncate ${mine ? 'font-extrabold' : 'font-semibold'}`}>
                        {mine && user ? `${r.displayName} (you)` : r.displayName}
                      </span>
                      {r.isGuestPreview && <span className="block text-[10px] text-slate-500">Not saved — log in to claim</span>}
                    </span>
                  </span>
                  <span role="cell" className={`text-center font-bold tabular-nums ${r.solved ? '' : 'text-rose-500'}`}>
                    {formatResultLabel(r)}
                  </span>
                  <span role="cell" className="text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatClock(r.timeMs)}
                  </span>
                  <span role="cell" className="flex justify-center">
                    {r.usedHint ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300" title="Used hint">
                        <Lightbulb className="h-3 w-3" aria-hidden /> Hint
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400" title="No hint">No hint</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {scope === 'friends' && user && (
        <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60">
          <p className="font-semibold">Add friends with a duel link</p>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Facebook only shares friends who also use DayDuel, so invite them with your personal link — they’re
            added automatically when they play.
          </p>
          <button
            type="button"
            onClick={() => void copyInvite()}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white dark:bg-white dark:text-slate-900"
          >
            <Copy className="h-4 w-4" aria-hidden /> Copy my duel link
          </button>
        </div>
      )}

      {!user && scope === 'everyone' && today && (
        <button
          type="button"
          onClick={() => openModal('auth', { authReason: 'leaderboard' })}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1877F2] py-3 text-sm font-bold text-white"
        >
          <FacebookIcon className="h-4 w-4" /> Continue with Facebook to claim your spot
        </button>
      )}
    </ModalShell>
  );
}

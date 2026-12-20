import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Share2 } from 'lucide-react';
import { ModalShell } from './ModalShell';
import { FacebookIcon } from '../common/FacebookIcon';
import { CARD_HEIGHT, CARD_WIDTH, canvasToBlob, renderShareCard } from '../../lib/shareCardCanvas';
import { buildDuelUrl, buildShareText } from '../../lib/shareText';
import { copyText } from '../../lib/clipboard';
import { computeStats } from '../../lib/streakCalculator';
import { activeEngine } from '../../games';
import { selectTodayResult, useGameStore } from '../../store/useGameStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';

/** Post-round share modal: copyable emoji grid + a generated PNG score card. */
export function ShareCardModal() {
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useUiStore((s) => s.toast);
  const user = useAuthStore((s) => s.user);
  const result = useGameStore(selectTodayResult);
  const feedback = useGameStore((s) => s.feedback);
  const history = useGameStore((s) => s.history);
  const dateKey = useGameStore((s) => s.dateKey);
  const floor = useGameStore((s) => s.bestStreakFloor);
  const highContrast = useGameStore((s) => s.settings.highContrast);

  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [renderError, setRenderError] = useState(false);
  const [copied, setCopied] = useState(false);

  const streak = useMemo(() => computeStats(history, dateKey, floor).currentStreak, [history, dateKey, floor]);
  const duelUrl = useMemo(() => buildDuelUrl(user?.id ?? null, dateKey), [user?.id, dateKey]);
  const displayUrl = `${window.location.host}${window.location.pathname === '/' ? '' : window.location.pathname}`;
  const displayName = user?.displayName ?? 'Guest Player';

  const text = useMemo(
    () =>
      result
        ? buildShareText({
            puzzleNumber: result.puzzleNumber,
            solved: result.solved,
            attempts: result.attempts,
            timeMs: result.timeMs,
            usedHint: result.usedHint,
            streak,
            feedback,
            highContrast,
            duelUrl,
            maxAttempts: activeEngine.maxAttempts,
          })
        : '',
    [result, streak, feedback, highContrast, duelUrl],
  );

  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    setPreview(null);
    setBlob(null);
    setRenderError(false);
    (async () => {
      try {
        const canvas = await renderShareCard({
          puzzleNumber: result.puzzleNumber,
          dateKey: result.dateKey,
          displayName,
          avatarUrl: user?.avatarUrl ?? null,
          solved: result.solved,
          attempts: result.attempts,
          timeMs: result.timeMs,
          usedHint: result.usedHint,
          streak,
          feedback,
          highContrast,
          url: displayUrl,
          maxAttempts: activeEngine.maxAttempts,
        });
        const b = await canvasToBlob(canvas);
        if (cancelled) return;
        setBlob(b);
        setPreview(canvas.toDataURL('image/png'));
      } catch {
        if (!cancelled) setRenderError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [result, displayName, user?.avatarUrl, streak, feedback, highContrast, displayUrl]);

  if (!result) return null;

  const fileName = `dayduel-${result.puzzleNumber}.png`;

  const onCopy = async () => {
    const ok = await copyText(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
    toast(ok ? 'Copied to clipboard' : 'Could not copy', ok ? 'success' : 'error');
  };

  const onDownload = () => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const onShare = async () => {
    try {
      if (blob && typeof File !== 'undefined' && navigator.canShare) {
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: `DayDuel #${result.puzzleNumber}`, text });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({ title: `DayDuel #${result.puzzleNumber}`, text });
        return;
      }
      // desktop browsers without the Web Share API: graceful clipboard fallback
      const ok = await copyText(text);
      toast(ok ? 'Sharing isn’t supported here — copied your score instead' : 'Sharing isn’t supported here', ok ? 'info' : 'error', 2600);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return; // user cancelled
      const ok = await copyText(text);
      toast(ok ? 'Couldn’t open share sheet — copied your score instead' : 'Could not share', ok ? 'info' : 'error', 2600);
    }
  };

  return (
    <ModalShell title={result.solved ? 'Share your score' : 'Share your round'} onClose={closeModal}>
      <div className="mx-auto overflow-hidden rounded-xl bg-slate-900 shadow-lg" style={{ aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}`, maxWidth: 300 }}>
        {preview ? (
          <img src={preview} alt={`Score card: ${result.solved ? `solved in ${result.attempts} of 6` : 'not solved'}`} className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-500" role="status">
            {renderError ? <span className="px-4 text-center text-sm">Couldn’t render the image — you can still copy the text below.</span> : <Loader2 className="h-6 w-6 animate-spin" aria-label="Rendering score card" />}
          </div>
        )}
      </div>

      <pre className="mt-4 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-100 p-3 text-sm leading-snug dark:bg-slate-800" aria-label="Shareable text">
        {text}
      </pre>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button type="button" onClick={() => void onCopy()} className="flex flex-col items-center gap-1 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
          {copied ? <Check className="h-5 w-5" aria-hidden /> : <Copy className="h-5 w-5" aria-hidden />}
          Copy text
        </button>
        <button type="button" onClick={onDownload} disabled={!blob} className="flex flex-col items-center gap-1 rounded-xl border border-slate-300 py-3 text-xs font-bold disabled:opacity-50 dark:border-slate-700">
          <Download className="h-5 w-5" aria-hidden />
          Download image
        </button>
        <button type="button" onClick={() => void onShare()} className="flex flex-col items-center gap-1 rounded-xl border border-slate-300 py-3 text-xs font-bold dark:border-slate-700">
          <Share2 className="h-5 w-5" aria-hidden />
          Share
        </button>
      </div>

      {!user && (
        <div className="mt-4 rounded-xl bg-blue-50 p-4 dark:bg-blue-500/10">
          <p className="text-sm font-semibold">Save this streak and join the leaderboard</p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Log in to sync across devices and get a personal duel link for friends.
          </p>
          <button
            type="button"
            onClick={() => openModal('auth', { authReason: 'finish' })}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1877F2] py-2.5 text-sm font-bold text-white"
          >
            <FacebookIcon className="h-4 w-4" /> Continue with Facebook
          </button>
        </div>
      )}
    </ModalShell>
  );
}

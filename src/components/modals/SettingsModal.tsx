import { Monitor, Moon, Sun } from 'lucide-react';
import { ModalShell } from './ModalShell';
import { FacebookIcon } from '../common/FacebookIcon';
import { Avatar } from '../common/Avatar';
import { useGameStore, type ThemePref } from '../../store/useGameStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useUiStore } from '../../store/useUiStore';
import { isDemo } from '../../lib/backend';

const THEMES: { id: ThemePref; label: string; Icon: typeof Sun }[] = [
  { id: 'system', label: 'System', Icon: Monitor },
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
];

const PREVIEW = [
  { cls: 'bg-correct', letter: 'A' },
  { cls: 'bg-present', letter: 'B' },
  { cls: 'bg-absent', letter: 'C' },
];

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-xl py-2 text-left"
    >
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-slate-500 dark:text-slate-400">{description}</span>
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-[1.5rem]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

export function SettingsModal() {
  const closeModal = useUiStore((s) => s.closeModal);
  const openModal = useUiStore((s) => s.openModal);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const user = useAuthStore((s) => s.user);

  return (
    <ModalShell title="Settings" onClose={closeModal}>
      <section aria-labelledby="theme-label">
        <h3 id="theme-label" className="mb-2 text-sm font-extrabold uppercase tracking-wide">Appearance</h3>
        <div role="radiogroup" aria-labelledby="theme-label" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {THEMES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={settings.theme === id}
              onClick={() => updateSettings({ theme: id })}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold ${
                settings.theme === id ? 'bg-white shadow dark:bg-slate-700' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-5">
        <Toggle
          checked={settings.highContrast}
          onChange={(v) => updateSettings({ highContrast: v })}
          label="Colorblind / High-Contrast Mode"
          description="Orange (correct) and blue (wrong spot) instead of green and yellow."
        />
        <div className="mt-2 flex items-center gap-1.5" aria-hidden>
          {PREVIEW.map(({ cls, letter }) => (
            <span key={letter} className={`flex h-8 w-8 items-center justify-center rounded text-sm font-extrabold text-white ${cls}`}>
              {letter}
            </span>
          ))}
        </div>
      </section>

      <section className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
        <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide">Account</h3>
        {user ? (
          <div className="flex items-center gap-3">
            <Avatar name={user.displayName} src={user.avatarUrl} size={40} />
            <div className="min-w-0 flex-1 truncate font-semibold">{user.displayName}</div>
            <button type="button" onClick={() => openModal('auth')} className="rounded-lg border px-3 py-1.5 text-sm font-semibold dark:border-slate-700">
              Manage
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openModal('auth', { authReason: 'header' })}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1877F2] py-3 text-sm font-bold text-white"
          >
            <FacebookIcon className="h-4 w-4" /> Continue with Facebook
          </button>
        )}
      </section>

      <section className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800">
        <span>DayDuel · Daily Word &amp; Anagram Duel</span>
        <span className={`rounded px-1.5 py-0.5 font-bold uppercase ${isDemo ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'}`}>
          {isDemo ? 'Demo mode' : 'Live'}
        </span>
      </section>
    </ModalShell>
  );
}

import type { Settings } from '../store/useGameStore';

/** Applies dark/light and the colorblind palette to <html>. Safe to call before React mounts. */
export function applyTheme(settings: Settings): void {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
  root.classList.toggle('dark', dark);
  root.dataset.contrast = settings.highContrast ? 'high' : 'normal';
  root.style.colorScheme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f172a' : '#ffffff');
}

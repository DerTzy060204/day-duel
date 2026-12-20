import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
const forceDemo = String(import.meta.env.VITE_DEMO_MODE ?? '').toLowerCase() === 'true';

/** Optional custom Facebook login link. When set, the login button sends players there instead of starting Supabase OAuth. */
export const customLoginUrl: string | null = (import.meta.env.VITE_FACEBOOK_LOGIN_URL as string | undefined)?.trim() || null;

/**
 * "Link-only" login: the custom link is NOT a Supabase authorize link (e.g. plain https://www.facebook.com/).
 * Facebook can't tell DayDuel who the player is, so after they come back the app creates a local account
 * for them automatically (display name chosen on the login screen). Data stays on this device.
 */
export const linkOnlyLogin: boolean = !!customLoginUrl && !customLoginUrl.includes('/auth/v1/authorize');

/** Demo Mode kicks in automatically when Supabase is not configured (or is forced on, or login is link-only). */
export const isDemoMode: boolean = forceDemo || !url || !anonKey || linkOnlyLogin;

export const supabase: SupabaseClient | null = isDemoMode
  ? null
  : createClient(url as string, anonKey as string, {
      auth: {
        // a hand-made /auth/v1/authorize link can't carry a PKCE challenge, so it returns the session via the implicit flow
        flowType: customLoginUrl ? 'implicit' : 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

/** Login wall: players must sign in with Facebook before they can play. Set VITE_REQUIRE_LOGIN=false for guest play. */
export const requireLogin: boolean = String(import.meta.env.VITE_REQUIRE_LOGIN ?? 'true').toLowerCase() !== 'false';

const VISIT_KEY = 'dayduel:fb-visit';

/** Remember that the player was sent to the Facebook link (and the name they chose). */
export function markFacebookVisit(displayName: string): void {
  try {
    localStorage.setItem(VISIT_KEY, JSON.stringify({ name: displayName.trim().slice(0, 30), at: Date.now() }));
  } catch {
    /* storage unavailable */
  }
}

/** Returns the saved visit (and clears it) if the player is back from the Facebook link. */
export function consumeFacebookVisit(): { name: string } | null {
  try {
    const raw = localStorage.getItem(VISIT_KEY);
    if (!raw) return null;
    localStorage.removeItem(VISIT_KEY);
    const v = JSON.parse(raw) as { name?: string };
    return { name: v.name?.trim() || `Player ${Math.floor(1000 + Math.random() * 9000)}` };
  } catch {
    return null;
  }
}

# DayDuel

A daily social word puzzle. Everyone in the world gets the **same 5-letter word each UTC day**, six guesses, a live solve timer, streaks, friend leaderboards and a shareable score card. By default players must **Continue with Facebook** before they can play (login wall). Set `VITE_REQUIRE_LOGIN=false` to allow guest play instead.

**Stack:** React + TypeScript + Vite · Tailwind CSS · Framer Motion · Zustand · Supabase (Auth + Postgres + RLS)

---

## 1. Run locally in Demo Mode (no setup)

```bash
npm install
npm run dev
```

Open the printed URL. With no Supabase variables set, DayDuel starts in **Demo Mode** automatically:

- The game is fully playable; progress is stored in `localStorage`.
- "Continue with Facebook" is **simulated locally** (pick any display name).
- Friends and "Everyone" leaderboards are filled with deterministic mocked players and avatars.
- Challenge links work: after playing, copy your duel link from the Share card (signed in) or Leaderboard → Friends, then open it in another tab. Try a mocked friend: `/?challenge=demo-player-1&date=<today UTC>`.

Useful commands:

```bash
npm test          # word evaluator (duplicate letters), seeded daily word, streak math, ranking
npm run typecheck
npm run build     # type-check + production build into dist/
```

Copy `.env.example` to `.env` to configure anything. `VITE_REQUIRE_LOGIN` (default `true`) turns the login wall on or off; `VITE_FACEBOOK_LOGIN_URL` optionally replaces the built-in Facebook OAuth with your own login link. Set `VITE_DEMO_MODE=true` to force Demo Mode even when Supabase keys are present.

### Using your own Facebook login link

Set `VITE_FACEBOOK_LOGIN_URL` in `.env` and the login button sends players to that link instead of starting the built-in flow. For it to actually log players in, it must be your **Supabase Facebook authorize link**, in this form:

```
https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/authorize?provider=facebook&redirect_to=https://your-site.com/
```

- `redirect_to` must be your app's address and must be listed under Supabase → Authentication → URL Configuration → **Redirect URLs**.
- The app switches to Supabase's implicit flow when this variable is set, so the session returns in the URL and is picked up automatically.
- A link to anything else (a plain Facebook page or a third-party login page) cannot create a session, so players would land back on the login screen.

### Link-only login (e.g. `VITE_FACEBOOK_LOGIN_URL=https://www.facebook.com/`)

If the link is **not** a Supabase authorize link, DayDuel runs in link-only mode: the player types a display name, is sent to the link, and when they return to the app an account is created for them automatically. Facebook does not tell DayDuel who the player is, so this is **not verified**. Accounts, streaks and the leaderboard live in this browser only (Demo-style storage with mocked friends), and anyone can pick any name. Use the Supabase link above for real Facebook accounts.

---

## 2. Create a Meta for Developers app (Facebook Login)

1. Go to <https://developers.facebook.com/apps> and click **Create App**.
2. Choose the **Authenticate and request data from users with Facebook Login** use case (or "Consumer"/"Other" depending on the current wizard), then finish creating the app.
3. In the app dashboard, add the **Facebook Login** product (Use cases → Authentication → Customize, or Products → Facebook Login → Set up).
4. Under **App settings → Basic**, copy the **App ID** and **App Secret**. Also fill in:
   - **Privacy Policy URL** (required to go Live)
   - **App domains**: your production domain (and Supabase's domain is not needed here)
   - **User data deletion** URL or instructions (required for Live apps)
5. Under **Facebook Login → Settings**, add this to **Valid OAuth Redirect URIs**:

   ```
   https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback
   ```

   (Find the exact URL in Supabase → Authentication → Providers → Facebook.)
6. Permissions: DayDuel needs only the default `public_profile` (name + photo) and `email`. It does **not** request `user_friends`.

> **Friends reality:** Meta only exposes friends who *also* authorized your app, and that requires App Review. DayDuel therefore builds friend lists from **duel links** (`?challenge=<userId>&date=<YYYY-MM-DD>`) instead of the Facebook friends API. When someone opens a link and signs in, you're connected as mutual friends.

---

## 3. Configure Supabase

1. Create a project at <https://supabase.com/dashboard>.
2. **Apply the schema:** SQL Editor → paste the contents of [`supabase/schema.sql`](supabase/schema.sql) → Run. It creates `profiles`, `daily_results`, `duel_connections`, indexes, the `daily_leaderboard` view, the `get_daily_leaderboard` / `get_challenge` / `connect_duel` functions, a signup trigger and all Row Level Security policies. It is safe to re-run.
3. **Enable Facebook:** Authentication → Providers → **Facebook** → enable, paste the Meta **App ID** and **App Secret**, save.
4. **Redirect URLs:** Authentication → URL Configuration:
   - **Site URL**: `http://localhost:5173` for development (your production URL later)
   - **Redirect URLs**: add `http://localhost:5173/**` and your production URL (`https://your-domain.com/**`)
5. **Environment variables:** copy `.env.example` to `.env` and fill in from Project Settings → API:

   ```env
   VITE_SUPABASE_URL=https://<YOUR-PROJECT-REF>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon public key>
   VITE_DEMO_MODE=false
   ```

   Restart `npm run dev`. The header badge in Settings changes from **Demo mode** to **Live**.

### What the database enforces

| Rule | How |
| --- | --- |
| Players write only their own results | RLS `insert` policy `user_id = auth.uid()` |
| One result per user per UTC date | `unique (user_id, puzzle_date)` and **no** UPDATE/DELETE policy |
| No results from the future | `before insert` trigger |
| Best streak is never lowered | `before update` trigger on `profiles` uses `greatest(old, new)` |
| Others' results visible only as summaries | Leaderboard view/functions expose rank, name, avatar, score, time, hint — never guess words |

> **Trust note:** the daily word is computed in the browser (it has to be, so the game works offline and as a guest). A determined player could therefore submit a fabricated result. This is the same trade-off most casual daily-word games make. If you need cheat resistance, move result validation to an Edge Function that recomputes the answer from the date and checks `guess_words`.

---

## 4. Test the Facebook login flow

1. `npm run dev`, play (or just finish) a round as a guest.
2. Click **Log in** → **Continue with Facebook** and approve.
3. You return to the app and see "progress synced". Verify in Supabase → Table Editor:
   - `profiles` has your Facebook name/avatar.
   - `daily_results` has today's row (merged from the guest round if the account had none for today).
4. **Merge check:** play on a second browser as a guest, then log in with the same Facebook account. The cloud result for a date always wins; only dates the account has no result for are uploaded, and best streak never decreases.
5. **Challenge check:** copy your duel link (Share card or Leaderboard → Friends → *Copy my duel link*), open it in a private window with a second account. You should see the "Beat <Name>'s 3/6 in 0:42" banner and, after login, a "You're friends now" confirmation; each account then appears in the other's Friends tab.

While your Meta app is in **Development mode**, only accounts listed under App roles (admins, developers, testers) can log in.

---

## 5. Production checklist

- [ ] Meta app switched from **Development** to **Live**
- [ ] **Privacy Policy URL** set and publicly reachable
- [ ] **User data deletion** callback URL or instructions provided
- [ ] App icon (1024×1024), category and contact email filled in
- [ ] Only `public_profile` + `email` requested (no App Review needed for these standard permissions). Requesting `user_friends` or anything advanced requires **App Review**, plus Business Verification for some permissions
- [ ] Production domain added to Meta **App domains** and Supabase **Redirect URLs / Site URL**
- [ ] Supabase redirect URI (`https://<ref>.supabase.co/auth/v1/callback`) listed in Facebook Login → Valid OAuth Redirect URIs
- [ ] `schema.sql` applied to the production project; RLS shows as enabled on all three tables
- [ ] `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` set in your host's environment (never the `service_role` key)
- [ ] Serve over HTTPS (required by Facebook Login and the Web Share API)
- [ ] Serve `index.html` for unknown paths (SPA fallback) so shared links open the app

---

## Project structure

```
src/
  games/
    types.ts                 DailyPuzzleEngine interface (shared contract)
    index.ts                 engine registry (add new modes here)
    word-duel/               target + accepted words, seeded daily pick, evaluator, engine, tests
  components/
    board/                   GameBoard, TileRow, MemoTile, OnScreenKeyboard, LiveTimer, …
    modals/                  Auth, Leaderboard, Stats, ShareCard, HowToPlay, Settings
  store/                     useGameStore, useAuthStore (+ ui and challenge stores)
  lib/                       supabaseClient, seedRng, streakCalculator, shareCardCanvas, demoData,
                             backend (Supabase / Demo implementations), ranking, dates
supabase/schema.sql          tables, indexes, view, functions, RLS
```

### Adding a new daily mode

Implement `DailyPuzzleEngine` (see `src/games/types.ts`), register it in `src/games/index.ts`, and build its board UI. Auth, streaks, leaderboards and sharing only consume the mode-agnostic `DayResult` (`src/types.ts`), so they need no changes.

### How puzzles are chosen

`puzzle #1` is `2026-01-01` (UTC). For day *n*, the answer is element *n mod N* of a list shuffled by a seeded PRNG (`xmur3` + `mulberry32`, seeded per cycle), so every player sees the same word, and no word repeats until the whole target list has been used.

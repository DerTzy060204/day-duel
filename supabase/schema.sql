-- =====================================================================
-- DayDuel — Supabase schema (idempotent: safe to re-run)
-- Run in the Supabase SQL Editor (or `supabase db push`).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- profiles: one row per auth user (public display info + streak summary)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  display_name    text not null default 'Player' check (char_length(display_name) between 1 and 80),
  avatar_url      text,
  current_streak  integer not null default 0 check (current_streak >= 0),
  longest_streak  integer not null default 0 check (longest_streak >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Never let a client lower a stored best streak (guest-merge safety), and keep updated_at fresh.
create or replace function public.profiles_before_update()
returns trigger language plpgsql as $$
begin
  new.longest_streak := greatest(old.longest_streak, new.longest_streak, new.current_streak);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_before_update on public.profiles;
create trigger trg_profiles_before_update
  before update on public.profiles
  for each row execute function public.profiles_before_update();

-- Auto-create a profile from Facebook metadata when a user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''),
             nullif(new.raw_user_meta_data ->> 'name', ''),
             'Player'),
    coalesce(nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
             nullif(new.raw_user_meta_data ->> 'picture', ''))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- daily_results: one finished round per user per UTC puzzle date (write-once)
-- ---------------------------------------------------------------------
create table if not exists public.daily_results (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  puzzle_date    date not null,
  puzzle_number  integer not null check (puzzle_number >= 1),
  solved         boolean not null,
  attempts       smallint not null check (attempts between 1 and 6),
  solve_time_ms  integer not null check (solve_time_ms >= 0 and solve_time_ms <= 86400000),
  used_hint      boolean not null default false,
  guess_words    text[] not null default '{}',
  created_at     timestamptz not null default now(),
  constraint daily_results_one_per_day unique (user_id, puzzle_date),
  -- a failed round always uses every attempt
  constraint daily_results_failed_uses_all check (solved or attempts = 6),
  constraint daily_results_words_len check (coalesce(array_length(guess_words, 1), 0) <= 6)
);

create index if not exists daily_results_date_rank_idx
  on public.daily_results (puzzle_date, solved desc, attempts asc, solve_time_ms asc, used_hint asc);
create index if not exists daily_results_user_idx
  on public.daily_results (user_id, puzzle_date desc);

-- No results from the future (UTC). Past days are allowed so a guest's history can be merged in.
create or replace function public.daily_results_guard()
returns trigger language plpgsql as $$
begin
  if new.puzzle_date > (now() at time zone 'utc')::date then
    raise exception 'puzzle_date % is in the future', new.puzzle_date using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_daily_results_guard on public.daily_results;
create trigger trg_daily_results_guard
  before insert on public.daily_results
  for each row execute function public.daily_results_guard();

-- ---------------------------------------------------------------------
-- duel_connections: mutual friend links (made via ?challenge= links / invites)
-- Stored once per pair in canonical order (user_a < user_b).
-- ---------------------------------------------------------------------
create table if not exists public.duel_connections (
  user_a      uuid not null references public.profiles (id) on delete cascade,
  user_b      uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);

create index if not exists duel_connections_b_idx on public.duel_connections (user_b);

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.daily_results    enable row level security;
alter table public.duel_connections enable row level security;

-- profiles: public display info is readable by everyone; you can only write your own row.
drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable" on public.profiles
  for select using (true);

drop policy if exists "insert own profile" on public.profiles;
create policy "insert own profile" on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- daily_results: you can read and insert only your own rows. No UPDATE or DELETE policy exists,
-- so a result is write-once per (user, puzzle_date). Other players' results are exposed only
-- through the summary view / functions below (which never include guess words).
drop policy if exists "read own results" on public.daily_results;
create policy "read own results" on public.daily_results
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "insert own results" on public.daily_results;
create policy "insert own results" on public.daily_results
  for insert to authenticated with check (user_id = auth.uid());

-- duel_connections: you can see links you are part of; links are created only via connect_duel().
drop policy if exists "read own connections" on public.duel_connections;
create policy "read own connections" on public.duel_connections
  for select to authenticated using (auth.uid() in (user_a, user_b));

drop policy if exists "delete own connections" on public.duel_connections;
create policy "delete own connections" on public.duel_connections
  for delete to authenticated using (auth.uid() in (user_a, user_b));

-- ---------------------------------------------------------------------
-- Leaderboard
-- Order: solved first -> fewer guesses -> faster time -> no hint before hint.
-- ---------------------------------------------------------------------

-- Public summary view (owner-executed, so it can read all rows, but exposes summary columns only).
create or replace view public.daily_leaderboard as
select
  r.puzzle_date,
  rank() over (
    partition by r.puzzle_date
    order by r.solved desc, r.attempts asc, r.solve_time_ms asc, r.used_hint asc
  ) as rank,
  r.user_id,
  p.display_name,
  p.avatar_url,
  r.solved,
  r.attempts,
  r.solve_time_ms,
  r.used_hint
from public.daily_results r
join public.profiles p on p.id = r.user_id;

revoke all on public.daily_leaderboard from public, anon, authenticated;
grant select on public.daily_leaderboard to anon, authenticated;

-- Leaderboard for one day. p_friends_only limits it to the caller + their duel connections.
create or replace function public.get_daily_leaderboard(
  p_date         date,
  p_friends_only boolean default false,
  p_limit        integer default 100
)
returns table (
  user_id       uuid,
  display_name  text,
  avatar_url    text,
  solved        boolean,
  attempts      smallint,
  solve_time_ms integer,
  used_hint     boolean
)
language sql stable security definer set search_path = public as $$
  select r.user_id, p.display_name, p.avatar_url, r.solved, r.attempts, r.solve_time_ms, r.used_hint
  from public.daily_results r
  join public.profiles p on p.id = r.user_id
  where r.puzzle_date = p_date
    and (
      not p_friends_only
      or (
        auth.uid() is not null
        and (
          r.user_id = auth.uid()
          or exists (
            select 1 from public.duel_connections c
            where (c.user_a = auth.uid() and c.user_b = r.user_id)
               or (c.user_b = auth.uid() and c.user_a = r.user_id)
          )
        )
      )
    )
  order by r.solved desc, r.attempts asc, r.solve_time_ms asc, r.used_hint asc, r.created_at asc
  limit greatest(1, least(coalesce(p_limit, 100), 200));
$$;

-- A challenger's public result for a given day (powers the "Beat <Name>'s 3/6 in 0:42" banner).
create or replace function public.get_challenge(p_user uuid, p_date date)
returns table (
  user_id       uuid,
  display_name  text,
  avatar_url    text,
  has_result    boolean,
  solved        boolean,
  attempts      smallint,
  solve_time_ms integer,
  used_hint     boolean
)
language sql stable security definer set search_path = public as $$
  select
    p.id,
    p.display_name,
    p.avatar_url,
    r.id is not null,
    coalesce(r.solved, false),
    coalesce(r.attempts, 0::smallint),
    coalesce(r.solve_time_ms, 0),
    coalesce(r.used_hint, false)
  from public.profiles p
  left join public.daily_results r on r.user_id = p.id and r.puzzle_date = p_date
  where p.id = p_user;
$$;

-- Create a mutual friend link between the caller and `friend`.
create or replace function public.connect_duel(friend uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if friend is null or friend = me then
    return;
  end if;
  if not exists (select 1 from public.profiles where id = friend) then
    raise exception 'Unknown player' using errcode = 'no_data_found';
  end if;
  insert into public.duel_connections (user_a, user_b)
  values (least(me, friend), greatest(me, friend))
  on conflict do nothing;
end;
$$;

revoke all on function public.get_daily_leaderboard(date, boolean, integer) from public;
revoke all on function public.get_challenge(uuid, date) from public;
revoke all on function public.connect_duel(uuid) from public;
grant execute on function public.get_daily_leaderboard(date, boolean, integer) to anon, authenticated;
grant execute on function public.get_challenge(uuid, date) to anon, authenticated;
grant execute on function public.connect_duel(uuid) to authenticated;

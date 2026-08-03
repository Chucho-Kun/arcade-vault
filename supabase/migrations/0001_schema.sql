-- profiles: one row per auth.users, holds the arcade username
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null unique check (username ~ '^[A-Za-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_public"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- games: catalog, replaces lib/games.ts
create table public.games (
  id         text primary key,
  title      text not null,
  short      text not null,
  long       text not null,
  cat        text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover      text not null,
  color      text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  plays      text not null,
  sort_order int  not null
);

alter table public.games enable row level security;

create policy "games_select_public"
  on public.games for select
  to anon, authenticated
  using (true);

-- scores: replaces lib/scores.ts's seededScores(); written only via the
-- submit_score RPC (see 0002_functions.sql), never inserted directly
create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete set null,
  player_name text not null,
  score       int  not null check (score >= 0),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);
create index scores_score_idx      on public.scores (score desc);
create index scores_created_idx    on public.scores (created_at desc);

alter table public.scores enable row level security;

create policy "scores_select_public"
  on public.scores for select
  to anon, authenticated
  using (true);

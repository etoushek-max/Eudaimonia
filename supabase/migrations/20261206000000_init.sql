-- Eudaimonia: first schema. One table per kind of thing the app keeps.
-- Every row belongs to one user (user_id) and is only visible to that user (row-level security).
-- `key` is the app's own id for the row; `data` is the full object as the app stores it, so the app
-- can rebuild its state exactly. The other columns copy the useful fields out for querying.
--
-- Apply: Supabase dashboard → SQL Editor → paste this file → Run (or `supabase db push` with the CLI).

-- One row per user: vision profile, influences ("make it yours") and terms consent.
create table public.user_state (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  vision_profile text,
  profile_updated_at timestamptz,
  tone text,
  terms_version text,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.habits (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  name text not null,
  area text not null,
  created_at timestamptz,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.habit_logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  day date not null,
  habit_id text not null,
  status text not null check (status in ('done', 'missed')),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.life_maps (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  taken_at timestamptz,
  scale text,
  focus text[] not null default '{}',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.area_details (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  area text not null,
  taken_at timestamptz,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.pulses (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  taken_at timestamptz,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.plan_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  day date,
  title text not null,
  done boolean not null default false,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Coach conversation and daily check-ins. thread = 'coach' or 'checkin:YYYY-MM-DD'.
create table public.messages (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  thread text not null,
  position integer not null,
  role text not null check (role in ('user', 'assistant')),
  content jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

create index messages_thread on public.messages (user_id, thread, position);
create index habit_logs_day on public.habit_logs (user_id, day);

-- Row-level security: each user reads and writes only their own rows.
do $$
declare t text;
begin
  foreach t in array array['user_state', 'habits', 'habit_logs', 'life_maps', 'area_details', 'pulses', 'plan_items', 'messages']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

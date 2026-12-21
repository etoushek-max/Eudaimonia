-- Eudaimonia: the accountability partner.
-- The server checks in on each user every few minutes (pg_cron → /api/accountability/tick), nudges
-- them closer to the time of each habit the more support they need, texts them if they opted in to
-- SMS, opens a Regroup after repeated misses, and (only if they set one up) texts their buddy.
--
-- Users can READ their own rows here. Every WRITE goes through the server (service role), so phone
-- numbers can only become "active" after the person replies YES to the opt-in text (CASL / TCPA).
--
-- Apply: Supabase dashboard → SQL Editor → paste this file → Run (or `supabase db push`).
-- Then set up the cron secrets (see docs/accountability.md).

-- One row per user: their accountability settings and SMS / buddy consent status.
create table public.accountability (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default false,
  -- IANA zone from the phone ("America/Toronto"), so the server knows their local time.
  timezone text not null default 'UTC',
  -- The user's own number (E.164), and whether they've confirmed it by replying YES.
  sms_phone text,
  sms_status text not null default 'off' check (sms_status in ('off', 'pending', 'active', 'stopped')),
  sms_invited_at timestamptz,
  sms_consent_at timestamptz,
  -- Optional buddy: gets one text after repeated misses, only after they reply YES themselves.
  buddy_name text,
  buddy_phone text,
  buddy_status text not null default 'off' check (buddy_status in ('off', 'pending', 'active', 'stopped')),
  buddy_invited_at timestamptz,
  buddy_consent_at timestamptz,
  buddy_after_misses integer not null default 3 check (buddy_after_misses between 2 and 7),
  -- Whether the buddy text names the habit ("the gym") or just says "their goal".
  buddy_shares_habit boolean not null default true,
  updated_at timestamptz not null default now()
);

create index accountability_sms_phone on public.accountability (sms_phone);
create index accountability_buddy_phone on public.accountability (buddy_phone);

-- Expo push tokens, one per installed device.
create table public.push_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null,
  platform text,
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

-- Everything the accountability partner did or heard: nudges sent, replies, snoozes, no-responses.
-- (user_id, commitment, step) is unique, so a nudge is never sent twice even if two ticks overlap.
-- commitment: 'habit:<id>:<YYYY-MM-DD>', 'plan:<id>', 'regroup:<habitId>:<date>', 'buddy:<habitId>:<date>', 'sms', 'buddy-sms'.
create table public.nudge_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  commitment text not null,
  step text not null,
  channel text not null check (channel in ('push', 'sms', 'buddy', 'app', 'none')),
  body text,
  status text not null default 'sent' check (status in ('sent', 'failed', 'skipped', 'received')),
  detail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, commitment, step)
);

create index nudge_events_recent on public.nudge_events (user_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['accountability', 'push_tokens', 'nudge_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "read own rows" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke all on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- ── The loop: every 5 minutes, ask the server to check on everyone ─────────────────────────────
-- Store two secrets in Supabase Vault (Dashboard → Project Settings → Vault, or SQL):
--   select vault.create_secret('https://eudaimonia.expo.app/api/accountability/tick', 'accountability_tick_url');
--   select vault.create_secret('<same value as ACCOUNTABILITY_CRON_SECRET on the server>', 'accountability_cron_secret');
-- Until both exist, the job runs and does nothing.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.accountability_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  tick_url text;
  secret text;
begin
  select decrypted_secret into tick_url from vault.decrypted_secrets where name = 'accountability_tick_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'accountability_cron_secret';
  if tick_url is null or secret is null then
    return;
  end if;
  perform net.http_post(
    url := tick_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end;
$$;

revoke all on function public.accountability_tick() from public, anon, authenticated;

select cron.schedule('accountability-tick', '*/5 * * * *', $$select public.accountability_tick()$$);

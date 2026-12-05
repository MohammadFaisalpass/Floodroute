-- =====================================================================
-- FloodRoute Phase 5: Weather/Marine Observations, Predictions & Anti-Gaming Trust
-- Apply with:  supabase db push        (Supabase CLI)
--         or:  paste into Dashboard > SQL Editor and run once.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. WEATHER OBSERVATIONS (normalized rainfall forecast snapshots)
-- ---------------------------------------------------------------------
create table if not exists public.weather_observations (
  id         uuid primary key default gen_random_uuid(),
  area_key   text not null,
  area_id    uuid references public.areas (id) on delete set null,
  latitude   double precision not null check (latitude between -90 and 90),
  longitude  double precision not null check (longitude between -180 and 180),
  source     text not null,
  fetched_at timestamptz not null default now(),
  valid_for  timestamptz not null,
  metric     text not null,
  value      double precision not null,
  unit       text not null,
  metadata   jsonb not null default '{}'::jsonb
);

create index if not exists weather_observations_area_valid_idx
  on public.weather_observations (area_key, valid_for desc);

create index if not exists weather_observations_fetched_at_idx
  on public.weather_observations (fetched_at desc);

alter table public.weather_observations enable row level security;
revoke all on public.weather_observations from anon, authenticated;
grant select on public.weather_observations to anon, authenticated;

drop policy if exists weather_observations_select_all on public.weather_observations;
create policy weather_observations_select_all on public.weather_observations
  for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------
-- 2. MARINE OBSERVATIONS (coastal sea-level/tide context only)
-- ---------------------------------------------------------------------
create table if not exists public.marine_observations (
  id                 uuid primary key default gen_random_uuid(),
  area_key           text not null,
  area_id            uuid references public.areas (id) on delete set null,
  latitude           double precision not null check (latitude between -90 and 90),
  longitude          double precision not null check (longitude between -180 and 180),
  source             text not null,
  fetched_at         timestamptz not null default now(),
  valid_for          timestamptz not null,
  metric             text not null,
  value              double precision not null,
  unit               text not null,
  is_contextual_only boolean not null default true,
  metadata           jsonb not null default '{}'::jsonb
);

create index if not exists marine_observations_area_valid_idx
  on public.marine_observations (area_key, valid_for desc);

create index if not exists marine_observations_fetched_at_idx
  on public.marine_observations (fetched_at desc);

alter table public.marine_observations enable row level security;
revoke all on public.marine_observations from anon, authenticated;
grant select on public.marine_observations to anon, authenticated;

drop policy if exists marine_observations_select_all on public.marine_observations;
create policy marine_observations_select_all on public.marine_observations
  for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------
-- 3. PREDICTIONS (auditable area warnings & departure estimates)
-- ---------------------------------------------------------------------
create table if not exists public.predictions (
  id              uuid primary key default gen_random_uuid(),
  prediction_type text not null check (prediction_type in ('area_flood_context', 'departure_window')),
  area_id         uuid references public.areas (id) on delete set null,
  area_key        text not null,
  generated_at    timestamptz not null default now(),
  valid_for       timestamptz not null,
  level           text not null,
  confidence      text not null check (confidence in ('low', 'medium', 'high')),
  explanation     jsonb not null default '[]'::jsonb,
  inputs          jsonb not null default '{}'::jsonb,
  model_version   text not null
);

create index if not exists predictions_area_generated_idx
  on public.predictions (area_key, generated_at desc);

create index if not exists predictions_valid_for_idx
  on public.predictions (valid_for desc);

alter table public.predictions enable row level security;
revoke all on public.predictions from anon, authenticated;
grant select on public.predictions to anon, authenticated;

drop policy if exists predictions_select_all on public.predictions;
create policy predictions_select_all on public.predictions
  for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------
-- 4. RETENTION POLICY HELPER (prune old forecast rows; no unbounded growth)
-- ---------------------------------------------------------------------
create or replace function public.prune_stale_forecasts(p_retain_hours integer default 72)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
  v_step    integer := 0;
begin
  delete from public.weather_observations
  where fetched_at < now() - make_interval(hours => p_retain_hours);
  get diagnostics v_step = row_count;
  v_deleted := v_deleted + v_step;

  delete from public.marine_observations
  where fetched_at < now() - make_interval(hours => p_retain_hours);
  get diagnostics v_step = row_count;
  v_deleted := v_deleted + v_step;

  delete from public.predictions
  where generated_at < now() - make_interval(hours => greatest(p_retain_hours, 168));
  get diagnostics v_step = row_count;
  v_deleted := v_deleted + v_step;

  return v_deleted;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. ANTI-GAMING REPORTER TRUST UPDATES
-- ---------------------------------------------------------------------
alter table public.reporter_trust
  add column if not exists rejected_reports integer not null default 0,
  add column if not exists reciprocal_confirmations integer not null default 0;

create or replace function public.recalculate_reporter_trust(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_indep     integer := 0;
  v_recip     integer := 0;
  v_incorrect integer := 0;
  v_rejected  integer := 0;
  v_pos       numeric;
  v_neg       numeric;
  v_score     numeric(4,3);
begin
  if p_user_id is null then
    return;
  end if;

  -- Detect reciprocal confirmations (voter also received a 'confirm' from p_user_id)
  select
    coalesce(count(*) filter (
      where rv.vote = 'confirm' and not exists (
        select 1
        from public.report_verifications rv2
        join public.reports r2 on r2.id = rv2.report_id
        where rv2.user_id = p_user_id
          and rv2.vote = 'confirm'
          and r2.user_id = rv.user_id
      )
    ), 0)::integer,
    coalesce(count(*) filter (
      where rv.vote = 'confirm' and exists (
        select 1
        from public.report_verifications rv2
        join public.reports r2 on r2.id = rv2.report_id
        where rv2.user_id = p_user_id
          and rv2.vote = 'confirm'
          and r2.user_id = rv.user_id
      )
    ), 0)::integer,
    coalesce(count(*) filter (where rv.vote = 'incorrect'), 0)::integer
  into v_indep, v_recip, v_incorrect
  from public.report_verifications rv
  join public.reports r on r.id = rv.report_id
  where r.user_id = p_user_id;

  select coalesce(count(*), 0)::integer
  into v_rejected
  from public.reports r
  where r.user_id = p_user_id
    and r.status = 'rejected';

  -- Reciprocal confirmations weighted 0.2x; moderation rejections weighted 2.0x; raw volume = 0x.
  v_pos := v_indep + (v_recip * 0.2);
  v_neg := v_incorrect + (v_rejected * 2.0);

  v_score := least(1.000, greatest(0.100,
    round(((v_pos + 2.0) / (v_pos + v_neg + 4.0))::numeric, 3)
  ));

  insert into public.reporter_trust (
    user_id,
    confirmed_outcomes,
    reciprocal_confirmations,
    disputed_outcomes,
    rejected_reports,
    trust_score,
    updated_at
  )
  values (p_user_id, v_indep, v_recip, v_incorrect, v_rejected, v_score, now())
  on conflict (user_id) do update
    set confirmed_outcomes       = excluded.confirmed_outcomes,
        reciprocal_confirmations = excluded.reciprocal_confirmations,
        disputed_outcomes        = excluded.disputed_outcomes,
        rejected_reports         = excluded.rejected_reports,
        trust_score              = excluded.trust_score,
        updated_at               = now();
end;
$$;

commit;

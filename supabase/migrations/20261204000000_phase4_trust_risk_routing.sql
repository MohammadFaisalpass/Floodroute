-- =====================================================================
-- FloodRoute Phase 4: Verifications, Reporter Trust & Risk Engine Config
-- Apply with:  supabase db push        (Supabase CLI)
--         or:  paste into Dashboard > SQL Editor and run once.
--
-- Design notes:
-- - Dynamic point-to-polyline matching (75 m threshold) is used on OSRM
--   GeoJSON LineString geometry, so persistent road_segments /
--   report_road_matches tables are not required in Phase 4.
-- - Anonymous route queries are intentionally NOT stored.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. REPORT VERIFICATIONS (unique per user + report)
-- ---------------------------------------------------------------------
create table if not exists public.report_verifications (
  id         uuid primary key default gen_random_uuid(),
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  vote       text not null check (vote in ('confirm', 'cleared', 'incorrect')),
  created_at timestamptz not null default now(),

  constraint report_verifications_unique_user_report unique (report_id, user_id)
);

create index if not exists report_verifications_report_vote_idx
  on public.report_verifications (report_id, vote);

create index if not exists report_verifications_user_created_idx
  on public.report_verifications (user_id, created_at desc);

alter table public.report_verifications enable row level security;

revoke all on public.report_verifications from anon, authenticated;
grant select on public.report_verifications to authenticated;
grant insert (report_id, user_id, vote) on public.report_verifications to authenticated;

drop policy if exists report_verifications_select_own on public.report_verifications;
create policy report_verifications_select_own on public.report_verifications
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists report_verifications_insert_own on public.report_verifications;
create policy report_verifications_insert_own on public.report_verifications
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.reports r
      where r.id = report_id
        and r.status <> 'rejected'
        and r.user_id <> (select auth.uid())
    )
  );

-- Public-safe aggregate view (never exposes voter user_id)
create or replace view public.report_verification_counts as
select
  report_id,
  count(*) filter (where vote = 'confirm')::integer   as confirm_count,
  count(*) filter (where vote = 'cleared')::integer   as cleared_count,
  count(*) filter (where vote = 'incorrect')::integer as incorrect_count
from public.report_verifications
group by report_id;

revoke all on public.report_verification_counts from anon, authenticated;
grant select on public.report_verification_counts to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. REPORTER TRUST (derived from verified outcomes, NOT raw volume)
-- ---------------------------------------------------------------------
create table if not exists public.reporter_trust (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  confirmed_outcomes integer not null default 0,
  disputed_outcomes  integer not null default 0,
  trust_score        numeric(4,3) not null default 0.500
                       check (trust_score between 0.100 and 1.000),
  updated_at         timestamptz not null default now()
);

alter table public.reporter_trust enable row level security;

revoke all on public.reporter_trust from anon, authenticated;
grant select on public.reporter_trust to authenticated;

drop policy if exists reporter_trust_select_own on public.reporter_trust;
create policy reporter_trust_select_own on public.reporter_trust
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Recalculates trust from verified outcomes with Bayesian smoothing (prior = 0.500)
create or replace function public.recalculate_reporter_trust(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_confirmed integer := 0;
  v_disputed  integer := 0;
  v_score     numeric(4,3);
begin
  if p_user_id is null then
    return;
  end if;

  select
    coalesce(count(*) filter (where rv.vote = 'confirm'), 0)::integer,
    coalesce(count(*) filter (where rv.vote = 'incorrect'), 0)::integer
  into v_confirmed, v_disputed
  from public.report_verifications rv
  join public.reports r on r.id = rv.report_id
  where r.user_id = p_user_id;

  -- Smoothed outcome ratio: starts at 0.500 with 4 pseudo-observations (2 positive, 2 negative)
  v_score := least(1.000, greatest(0.100,
    round(((v_confirmed + 2.0) / (v_confirmed + v_disputed + 4.0))::numeric, 3)
  ));

  insert into public.reporter_trust (user_id, confirmed_outcomes, disputed_outcomes, trust_score, updated_at)
  values (p_user_id, v_confirmed, v_disputed, v_score, now())
  on conflict (user_id) do update
    set confirmed_outcomes = excluded.confirmed_outcomes,
        disputed_outcomes  = excluded.disputed_outcomes,
        trust_score        = excluded.trust_score,
        updated_at         = now();
end;
$$;

create or replace function public.handle_verification_trust_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report_id uuid;
  v_author_id uuid;
begin
  v_report_id := coalesce(new.report_id, old.report_id);
  select user_id into v_author_id from public.reports where id = v_report_id;
  perform public.recalculate_reporter_trust(v_author_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists report_verifications_trust_trg on public.report_verifications;
create trigger report_verifications_trust_trg
  after insert or update or delete on public.report_verifications
  for each row execute function public.handle_verification_trust_update();

-- ---------------------------------------------------------------------
-- 3. RISK ENGINE CONFIG / VERSIONING
-- ---------------------------------------------------------------------
create table if not exists public.risk_engine_configs (
  version     text primary key,
  config      jsonb not null,
  description text,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now()
);

alter table public.risk_engine_configs enable row level security;

revoke all on public.risk_engine_configs from anon, authenticated;
grant select on public.risk_engine_configs to anon, authenticated;

drop policy if exists risk_engine_configs_select_all on public.risk_engine_configs;
create policy risk_engine_configs_select_all on public.risk_engine_configs
  for select to anon, authenticated
  using (true);

insert into public.risk_engine_configs (version, config, description, is_active)
values (
  'v1.0.0',
  '{
    "matchThresholdMeters": 75,
    "depthWeights": { "ankle": 0.3, "knee": 0.65, "waist": 1.0, "unknown": 0.45 },
    "timeDecayHalfLifeMinutes": 60,
    "statusMultipliers": { "active": 1.0, "approved": 1.0, "expired": 0.25, "cleared": 0.08, "rejected": 0 },
    "vehicleDepthMultipliers": {
      "car": { "ankle": 0.5, "knee": 1.15, "waist": 1.6, "unknown": 0.9 },
      "bicycle": { "ankle": 0.9, "knee": 1.45, "waist": 1.75, "unknown": 1.1 },
      "foot": { "ankle": 1.0, "knee": 1.5, "waist": 1.8, "unknown": 1.15 },
      "rickshaw": { "ankle": 0.8, "knee": 1.35, "waist": 1.7, "unknown": 1.05 },
      "bus": { "ankle": 0.35, "knee": 0.85, "waist": 1.4, "unknown": 0.8 }
    },
    "confirmationBoostPerVote": 0.15,
    "maxConfirmationBoostVotes": 5,
    "minDisputeMultiplier": 0.15,
    "reporterTrustBounds": { "min": 0.4, "max": 1.3, "defaultTrust": 0.5 },
    "saturationScale": 2.2
  }'::jsonb,
  'Phase 4 initial transparent risk engine configuration.',
  true
)
on conflict (version) do nothing;

commit;

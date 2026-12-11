-- FloodRoute Phase 6/7 foundation: verified places, audit, SOS demo, simulation and idempotency.
-- Apply only after Phase 3 lifecycle, Phase 4 trust and Phase 5 weather migrations have been
-- reviewed and applied. This migration does not modify or delete existing report rows.
begin;

do $phase6$
declare missing text[] := '{}';
begin
  if to_regclass('public.reports') is null then missing := array_append(missing, 'public.reports'); end if;
  if to_regclass('public.profiles') is null then missing := array_append(missing, 'public.profiles'); end if;
  if to_regclass('public.public_reports') is null then missing := array_append(missing, 'public.public_reports (Phase 3 lifecycle)'); end if;
  if to_regclass('public.report_verifications') is null then missing := array_append(missing, 'public.report_verifications (Phase 4)'); end if;
  if to_regclass('public.reporter_trust') is null then missing := array_append(missing, 'public.reporter_trust (Phase 4/5)'); end if;
  if to_regprocedure('public.prune_stale_forecasts(integer)') is null then missing := array_append(missing, 'public.prune_stale_forecasts(integer) (Phase 5)'); end if;
  if array_length(missing, 1) > 0 then
    raise exception 'Phase 6 migration prerequisites are missing: %. Apply and verify earlier migrations first. Nothing was changed.', array_to_string(missing, ', ');
  end if;
end $phase6$;

alter table public.reports add column if not exists idempotency_key text;
create unique index if not exists reports_user_idempotency_key_uidx
  on public.reports (user_id, idempotency_key)
  where idempotency_key is not null;

-- Phase 2 granted INSERT only on an explicit column list. Offline sync now also
-- needs this single client-generated key for safe replay detection.
grant select (idempotency_key) on public.reports to authenticated;
grant insert (idempotency_key) on public.reports to authenticated;

create table if not exists public.verified_places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 180),
  type text not null check (type in ('shelter','hospital')),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  address text,
  contact text,
  source_name text not null check (char_length(btrim(source_name)) between 2 and 240),
  source_url text,
  last_verified_at timestamptz not null,
  is_verified boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists verified_places_type_verified_idx
  on public.verified_places (type, last_verified_at desc) where is_verified;
create index if not exists verified_places_coordinates_idx
  on public.verified_places (latitude, longitude) where is_verified;

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (action in ('approve','reject','clear')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists moderation_actions_report_created_idx
  on public.moderation_actions (report_id, created_at desc);

create table if not exists public.sos_demo_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  message text not null check (char_length(message) between 1 and 500),
  simulated_status text not null default 'simulated' check (simulated_status in ('simulated','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists sos_demo_events_user_created_idx
  on public.sos_demo_events (user_id, created_at desc);

create table if not exists public.simulation_scenarios (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  scenario_type text not null check (scenario_type in ('fake_rain','high_tide','waterlogging')),
  area_name text not null,
  payload jsonb not null default '{}'::jsonb,
  is_active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists simulation_scenarios_active_idx
  on public.simulation_scenarios (is_active, created_at desc);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_created_idx on public.audit_logs (actor_id, created_at desc);

-- The role check is centralized in a SECURITY DEFINER function to avoid recursive profile RLS.
create or replace function public.is_floodroute_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;
revoke all on function public.is_floodroute_admin() from public, anon;
grant execute on function public.is_floodroute_admin() to authenticated, service_role;


-- Atomic moderation operation; callable only by the server service-role client.
create or replace function public.admin_moderate_report(
  p_report_id uuid, p_actor_id uuid, p_action text, p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $phase6$
declare v_status text;
begin
  v_status := case p_action when 'approve' then 'approved' when 'reject' then 'rejected' when 'clear' then 'cleared' else null end;
  if v_status is null then raise exception 'Unsupported moderation action.' using errcode = '22023'; end if;
  update public.reports set status = v_status
    where id = p_report_id and coalesce(is_demo, false) = false;
  if not found then raise exception 'Real report not found.' using errcode = 'P0002'; end if;
  insert into public.moderation_actions(report_id, actor_id, action, note)
    values (p_report_id, p_actor_id, p_action, nullif(p_note, ''));
  insert into public.audit_logs(actor_id, action, target_type, target_id, metadata)
    values (p_actor_id, 'report.' || p_action, 'report', p_report_id::text, jsonb_build_object('note', nullif(p_note, '')));
  return v_status;
end;
$phase6$;
revoke all on function public.admin_moderate_report(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_moderate_report(uuid, uuid, text, text) to service_role;

alter table public.verified_places enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.sos_demo_events enable row level security;
alter table public.simulation_scenarios enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists verified_places_public_read on public.verified_places;
create policy verified_places_public_read on public.verified_places
  for select to anon, authenticated using (is_verified = true);
drop policy if exists verified_places_admin_all on public.verified_places;
create policy verified_places_admin_all on public.verified_places
  for all to authenticated using (public.is_floodroute_admin()) with check (public.is_floodroute_admin());

drop policy if exists moderation_actions_admin_only on public.moderation_actions;
create policy moderation_actions_admin_only on public.moderation_actions
  for all to authenticated using (public.is_floodroute_admin()) with check (public.is_floodroute_admin());

drop policy if exists sos_demo_insert_own on public.sos_demo_events;
create policy sos_demo_insert_own on public.sos_demo_events
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists sos_demo_read_own on public.sos_demo_events;
create policy sos_demo_read_own on public.sos_demo_events
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists simulation_scenarios_admin_only on public.simulation_scenarios;
create policy simulation_scenarios_admin_only on public.simulation_scenarios
  for all to authenticated using (public.is_floodroute_admin()) with check (public.is_floodroute_admin());

drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs
  for select to authenticated using (public.is_floodroute_admin());
drop policy if exists audit_logs_service_insert on public.audit_logs;
create policy audit_logs_service_insert on public.audit_logs
  for insert to service_role with check (true);

revoke all on public.verified_places, public.moderation_actions, public.sos_demo_events,
  public.simulation_scenarios, public.audit_logs from anon, authenticated;
grant select on public.verified_places to anon, authenticated;
grant insert, select on public.sos_demo_events to authenticated;
grant select, insert, update, delete on public.verified_places,
  public.moderation_actions, public.simulation_scenarios to authenticated;
grant select on public.audit_logs to authenticated;
grant all on public.verified_places, public.moderation_actions, public.sos_demo_events,
  public.simulation_scenarios, public.audit_logs to service_role;

commit;

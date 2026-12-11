-- FloodRoute Phase 3: report lifecycle, safe public map view and realtime hints.
-- Reconstructed from docs/PHASE3.md and the live Phase 3 API contract.
-- Additive to existing Phase 2 data. Existing report IDs, statuses, observed_at and
-- expires_at values are deliberately preserved (fingerprint must remain unchanged).
begin;

do $preflight$
begin
  if to_regclass('public.reports') is null then
    raise exception 'Phase 3 requires public.reports from Phase 2. Nothing was changed.';
  end if;
  if to_regclass('public.profiles') is null then
    raise exception 'Phase 3 requires public.profiles from Phase 2. Nothing was changed.';
  end if;
  if to_regprocedure('public.set_updated_at()') is null then
    raise exception 'Phase 3 requires public.set_updated_at(). Nothing was changed.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='reports'
      and column_name in ('id','user_id','latitude','longitude','depth_category','description','observed_at','created_at','status','expires_at','photo_path')
    having count(*) = 11
  ) then
    raise exception 'Phase 3 found an unexpected reports schema. Inspect Phase 2 before proceeding. Nothing was changed.';
  end if;
end
$preflight$;

-- Lifecycle metadata. These ALTERs do not rewrite existing report rows.
alter table public.reports add column if not exists is_demo boolean not null default false;
alter table public.reports add column if not exists expired_at timestamptz;
alter table public.reports add column if not exists cleared_at timestamptz;
alter table public.reports add column if not exists moderated_at timestamptz;
alter table public.reports add column if not exists moderation_note text;
alter table public.reports add column if not exists moderated_by uuid references auth.users(id) on delete set null;

-- Demo rows have no account owner. Existing real reports keep their user_id.
alter table public.reports alter column user_id drop not null;
alter table public.reports alter column status set default 'active';

-- Preserve legacy values (including approved) while allowing lifecycle states.
alter table public.reports drop constraint if exists reports_status_valid;
alter table public.reports add constraint reports_status_valid
  check (status in ('pending','approved','active','expired','cleared','rejected')) not valid;

-- Replace the Phase 2 creation-time expiry rule. Existing rows are not rewritten.
alter table public.reports drop constraint if exists reports_expiry_after_creation;
alter table public.reports drop constraint if exists reports_expiry_after_observed;
alter table public.reports add constraint reports_expiry_after_observed
  check (expires_at > observed_at) not valid;

create index if not exists reports_live_map_idx
  on public.reports (observed_at desc, latitude, longitude)
  where status in ('active','approved','expired','cleared');
create index if not exists reports_demo_status_idx
  on public.reports (is_demo, status, observed_at desc);
create index if not exists reports_expiry_active_idx
  on public.reports (expires_at)
  where status in ('active','approved');

-- Keep the lifecycle window in one SQL function; application constant is 3 hours.
create or replace function public.report_live_window()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '3 hours'; $$;

create or replace function public.reports_apply_lifecycle_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_demo is null then new.is_demo := false; end if;
    -- Always derive expiry from observation time for new rows; clients cannot choose it.
    new.expires_at := new.observed_at + public.report_live_window();
    if new.status is null then new.status := 'active'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reports_apply_lifecycle_defaults on public.reports;
create trigger reports_apply_lifecycle_defaults
  before insert on public.reports
  for each row execute function public.reports_apply_lifecycle_defaults();

-- Expiry changes state only; it never deletes reports.
create or replace function public.expire_stale_reports()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  update public.reports
     set status = 'expired',
         expired_at = coalesce(expired_at, now())
   where status in ('active','approved')
     and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.expire_stale_reports() from public, anon, authenticated;
grant execute on function public.expire_stale_reports() to service_role;

-- Moderation functions are server/service-role only. They never modify demo rows.
create or replace function public.clear_report(p_report_id uuid, p_actor_id uuid, p_note text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reports
     set status='cleared', cleared_at=now(), moderated_at=now(),
         moderated_by=p_actor_id, moderation_note=nullif(p_note,'')
   where id=p_report_id and coalesce(is_demo,false)=false
     and status not in ('rejected','cleared');
  return found;
end;
$$;

create or replace function public.reject_report(p_report_id uuid, p_actor_id uuid, p_note text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reports
     set status='rejected', moderated_at=now(),
         moderated_by=p_actor_id, moderation_note=nullif(p_note,'')
   where id=p_report_id and coalesce(is_demo,false)=false
     and status <> 'rejected';
  return found;
end;
$$;
revoke all on function public.clear_report(uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.reject_report(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.clear_report(uuid,uuid,text) to service_role;
grant execute on function public.reject_report(uuid,uuid,text) to service_role;

-- Public map projection: no owner, free text, moderation note or storage path.
-- Legacy approved rows are presented as active/expired without rewriting their stored status.
drop view if exists public.public_reports;
create view public.public_reports as
select
  r.id,
  r.latitude,
  r.longitude,
  r.depth_category,
  r.observed_at,
  case
    when r.status in ('approved','active') and r.expires_at <= now() then 'expired'
    when r.status = 'approved' then 'active'
    else r.status
  end as status,
  r.expires_at,
  r.is_demo,
  (r.photo_path is not null) as has_photo
from public.reports r
where r.status <> 'rejected'
  and r.status <> 'pending'
  and r.observed_at >= now() - interval '24 hours';

revoke all on public.public_reports from public;
grant select on public.public_reports to anon, authenticated;

-- Broadcast only a report identifier/status hint. Clients must re-fetch the safe view.
create or replace function public.reports_broadcast_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid; v_status text; v_op text;
begin
  if tg_op = 'DELETE' then
    v_id := old.id; v_status := old.status; v_op := 'DELETE';
  else
    v_id := new.id; v_status := new.status; v_op := tg_op;
  end if;
  begin
    perform realtime.send(
      jsonb_build_object('id', v_id, 'status', v_status, 'op', v_op),
      'report_changed',
      'map:reports',
      false
    );
  exception when others then
    -- Realtime is an optimization; the API's 60-second polling remains authoritative.
    null;
  end;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists reports_broadcast_change on public.reports;
create trigger reports_broadcast_change
  after insert or update or delete on public.reports
  for each row execute function public.reports_broadcast_change();

-- Optional pg_cron schedule. If the extension is unavailable, the API job/CLI is the fallback.
do $cron$
begin
  if exists (select 1 from pg_extension where extname='pg_cron') then
    if exists (select 1 from cron.job where jobname='floodroute-expire-reports') then
      perform cron.unschedule(jobid) from cron.job where jobname='floodroute-expire-reports';
    end if;
    perform cron.schedule(
      'floodroute-expire-reports',
      '*/5 * * * *',
      'select public.expire_stale_reports();'
    );
  else
    raise notice 'pg_cron is not enabled; use npm run job:expire or EXPIRY_JOB_ENABLED=true.';
  end if;
exception when undefined_table or invalid_schema_name then
  raise notice 'pg_cron catalog is unavailable; use the API expiry job/CLI fallback.';
end
$cron$;

commit;

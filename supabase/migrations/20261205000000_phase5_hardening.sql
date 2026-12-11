-- FloodRoute Phase 5 hardening: verification RLS and privileged maintenance RPCs.
-- Apply after Phase 3, Phase 4 and Phase 5 migrations.
begin;

do $preflight$
declare missing text[] := '{}';
begin
  if to_regclass('public.reports') is null then missing := array_append(missing,'public.reports'); end if;
  if to_regclass('public.report_verifications') is null then missing := array_append(missing,'public.report_verifications'); end if;
  if to_regclass('public.reporter_trust') is null then missing := array_append(missing,'public.reporter_trust'); end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='reporter_trust'
      and column_name in ('rejected_reports','reciprocal_confirmations')
    having count(*)=2
  ) then missing := array_append(missing,'Phase 5 reporter_trust columns'); end if;
  if to_regprocedure('public.recalculate_reporter_trust(uuid)') is null then missing := array_append(missing,'public.recalculate_reporter_trust(uuid)'); end if;
  if to_regprocedure('public.prune_stale_forecasts(integer)') is null then missing := array_append(missing,'public.prune_stale_forecasts(integer)'); end if;
  if to_regprocedure('public.expire_stale_reports()') is null then missing := array_append(missing,'public.expire_stale_reports() (Phase 3)'); end if;
  if to_regprocedure('public.reject_report(uuid,uuid,text)') is null then missing := array_append(missing,'public.reject_report(uuid,uuid,text) (Phase 3)'); end if;
  if to_regprocedure('public.clear_report(uuid,uuid,text)') is null then missing := array_append(missing,'public.clear_report(uuid,uuid,text) (Phase 3)'); end if;
  if cardinality(missing)>0 then
    raise exception 'Phase 5 hardening prerequisites missing: %. Nothing was changed.',array_to_string(missing,', ');
  end if;
end
$preflight$;

create or replace function public.can_verify_report(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports r
    where r.id=p_report_id
      and r.status not in ('rejected','pending')
      and (r.user_id is null or r.user_id <> (select auth.uid()))
  );
$$;
revoke all on function public.can_verify_report(uuid) from public, anon;
grant execute on function public.can_verify_report(uuid) to authenticated, service_role;

drop policy if exists report_verifications_insert_own on public.report_verifications;
create policy report_verifications_insert_own on public.report_verifications
  for insert to authenticated
  with check (
    user_id=(select auth.uid())
    and public.can_verify_report(report_id)
  );

revoke all on function public.recalculate_reporter_trust(uuid) from public, anon, authenticated;
grant execute on function public.recalculate_reporter_trust(uuid) to service_role;

revoke all on function public.prune_stale_forecasts(integer) from public, anon, authenticated;
grant execute on function public.prune_stale_forecasts(integer) to service_role;

revoke all on function public.expire_stale_reports() from public, anon, authenticated;
grant execute on function public.expire_stale_reports() to service_role;

revoke all on function public.reject_report(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.reject_report(uuid,uuid,text) to service_role;

revoke all on function public.clear_report(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.clear_report(uuid,uuid,text) to service_role;

commit;

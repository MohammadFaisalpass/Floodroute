-- Secure public map views without exposing private report columns.
-- public_reports is queried through the server's anon client; its base-table access is
-- restricted to map-safe columns and public live-window rows by grants + RLS.
begin;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon;

create or replace function private.report_has_public_photo(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports r
    where r.id = p_report_id and r.photo_path is not null
      and r.status not in ('pending', 'rejected')
      and r.observed_at >= now() - interval '24 hours'
      and coalesce(r.is_demo, false) = false
  );
$$;
revoke all on function private.report_has_public_photo(uuid) from public, authenticated;
grant execute on function private.report_has_public_photo(uuid) to anon;

drop policy if exists reports_public_map_read on public.reports;
create policy reports_public_map_read on public.reports for select to anon
using (status not in ('pending', 'rejected')
  and observed_at >= now() - interval '24 hours'
  and coalesce(is_demo, false) = false);

grant select (id, latitude, longitude, depth_category, observed_at, status, expires_at, is_demo)
on public.reports to anon;

create or replace view public.public_reports with (security_invoker = true) as
select r.id, r.latitude, r.longitude, r.depth_category, r.observed_at,
  case when r.status in ('approved','active') and r.expires_at <= now() then 'expired'
       when r.status = 'approved' then 'active' else r.status end as status,
  r.expires_at, r.is_demo, private.report_has_public_photo(r.id) as has_photo
from public.reports r
where r.status not in ('rejected','pending')
  and r.observed_at >= now() - interval '24 hours'
  and coalesce(r.is_demo, false) = false;

revoke all on public.public_reports from public, authenticated;
grant select on public.public_reports to anon, service_role;

alter view public.report_verification_counts set (security_invoker = true);
revoke all on public.report_verification_counts from public, anon, authenticated;
grant select on public.report_verification_counts to service_role;

alter function public.report_live_window() set search_path = '';
alter function public.reports_apply_lifecycle_defaults() set search_path = '';
commit;

begin;

create or replace function public.admin_delete_report(
  p_report_id uuid,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_report public.reports;
  v_verification_count integer;
  v_moderation_count integer;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and role = 'admin'
  ) then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;

  select * into v_report
  from public.reports
  where id = p_report_id and coalesce(is_demo, false) = false
  for update;

  if not found then
    raise exception 'Real report not found.' using errcode = 'P0002';
  end if;

  select count(*)::integer into v_verification_count
  from public.report_verifications where report_id = p_report_id;
  select count(*)::integer into v_moderation_count
  from public.moderation_actions where report_id = p_report_id;

  insert into public.audit_logs(actor_id, action, target_type, target_id, metadata)
  values (
    p_actor_id, 'report.deleted', 'report', p_report_id::text,
    jsonb_build_object(
      'status', v_report.status,
      'depth_category', v_report.depth_category,
      'observed_at', v_report.observed_at,
      'is_demo', v_report.is_demo,
      'verification_count', v_verification_count,
      'moderation_action_count', v_moderation_count
    )
  );

  delete from public.moderation_actions where report_id = p_report_id;
  delete from public.reports where id = p_report_id;

  return jsonb_build_object(
    'id', p_report_id, 'deleted', true,
    'verification_count_removed', v_verification_count,
    'moderation_history_count_removed', v_moderation_count
  );
end;
$function$;

revoke all on function public.admin_delete_report(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_delete_report(uuid, uuid) to service_role;

commit;

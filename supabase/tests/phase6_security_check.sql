-- Run against a migrated FloodRoute project with a privileged SQL session.
-- These assertions intentionally fail closed when the security contract regresses.
do $$
declare
  v_unprotected_tables integer;
  v_public_view_options text[];
  v_verification_view_options text[];
begin
  select count(*) into v_unprotected_tables
  from pg_class c
  join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;

  if v_unprotected_tables <> 0 then
    raise exception 'Expected RLS on every public table; found % unprotected table(s).', v_unprotected_tables;
  end if;

  select c.reloptions into v_public_view_options
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname='public_reports' and c.relkind='v';

  if not coalesce(v_public_view_options @> array['security_invoker=true'], false) then
    raise exception 'public.public_reports must use security_invoker=true.';
  end if;

  select c.reloptions into v_verification_view_options
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname='report_verification_counts' and c.relkind='v';

  if not coalesce(v_verification_view_options @> array['security_invoker=true'], false) then
    raise exception 'public.report_verification_counts must use security_invoker=true.';
  end if;

  if has_column_privilege('anon','public.reports','description','select')
     or has_column_privilege('anon','public.reports','photo_path','select') then
    raise exception 'anon must not read report descriptions or storage paths.';
  end if;

  if not has_table_privilege('anon','public.public_reports','select') then
    raise exception 'anon must retain access to the public map view.';
  end if;

  if has_table_privilege('anon','public.report_verification_counts','select')
     or has_table_privilege('authenticated','public.report_verification_counts','select') then
    raise exception 'Verification count view must not be directly exposed to anon/authenticated.';
  end if;

  if has_function_privilege('anon','public.admin_moderate_report(uuid,uuid,text,text)','execute')
     or has_function_privilege('authenticated','public.admin_moderate_report(uuid,uuid,text,text)','execute') then
    raise exception 'Admin moderation RPC must not be callable by client roles.';
  end if;

  if not has_function_privilege('service_role','public.admin_moderate_report(uuid,uuid,text,text)','execute') then
    raise exception 'service_role must be able to execute admin moderation RPC.';
  end if;

  if has_function_privilege('anon','public.admin_create_verified_place(uuid,text,text,double precision,double precision,text,text,text,text,timestamptz)','execute')
     or has_function_privilege('authenticated','public.admin_create_verified_place(uuid,text,text,double precision,double precision,text,text,text,text,timestamptz)','execute')
     or has_function_privilege('anon','public.admin_create_simulation(uuid,text,text,text,jsonb,boolean)','execute')
     or has_function_privilege('authenticated','public.admin_create_simulation(uuid,text,text,text,jsonb,boolean)','execute')
     or has_function_privilege('anon','public.admin_set_simulation_active(uuid,uuid,boolean)','execute')
     or has_function_privilege('authenticated','public.admin_set_simulation_active(uuid,uuid,boolean)','execute') then
    raise exception 'Admin place/simulation RPCs must not be callable by client roles.';
  end if;
end;
$$;

select 'FloodRoute Phase 6 security assertions passed' as result;

-- Make each admin curation/simulation write and its audit event atomic.
begin;

create or replace function public.admin_create_verified_place(
  p_actor_id uuid, p_name text, p_type text, p_latitude double precision, p_longitude double precision,
  p_address text, p_contact text, p_source_name text, p_source_url text, p_last_verified_at timestamptz
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_place public.verified_places;
begin
  insert into public.verified_places
    (name,type,latitude,longitude,address,contact,source_name,source_url,last_verified_at,is_verified,created_by)
  values (p_name,p_type,p_latitude,p_longitude,p_address,p_contact,p_source_name,p_source_url,p_last_verified_at,true,p_actor_id)
  returning * into v_place;
  insert into public.audit_logs(actor_id,action,target_type,target_id,metadata)
  values (p_actor_id,'place.verified','verified_place',v_place.id::text,
    jsonb_build_object('type',v_place.type,'source_name',v_place.source_name));
  return jsonb_build_object('id',v_place.id,'name',v_place.name,'type',v_place.type,
    'latitude',v_place.latitude,'longitude',v_place.longitude,'address',v_place.address,
    'contact',v_place.contact,'source_name',v_place.source_name,'source_url',v_place.source_url,
    'last_verified_at',v_place.last_verified_at,'is_verified',v_place.is_verified);
end;
$$;
revoke all on function public.admin_create_verified_place(uuid,text,text,double precision,double precision,text,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.admin_create_verified_place(uuid,text,text,double precision,double precision,text,text,text,text,timestamptz) to service_role;

create or replace function public.admin_create_simulation(
  p_actor_id uuid, p_name text, p_scenario_type text, p_area_name text, p_payload jsonb, p_active boolean
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_scenario public.simulation_scenarios;
begin
  insert into public.simulation_scenarios(name,scenario_type,area_name,payload,is_active,created_by)
  values (p_name,p_scenario_type,p_area_name,coalesce(p_payload,'{}'::jsonb),coalesce(p_active,false),p_actor_id)
  returning * into v_scenario;
  insert into public.audit_logs(actor_id,action,target_type,target_id,metadata)
  values (p_actor_id,'simulation.created','simulation_scenario',v_scenario.id::text,
    jsonb_build_object('scenario_type',v_scenario.scenario_type,'area_name',v_scenario.area_name,'is_active',v_scenario.is_active));
  return jsonb_build_object('id',v_scenario.id,'name',v_scenario.name,'scenario_type',v_scenario.scenario_type,
    'area_name',v_scenario.area_name,'payload',v_scenario.payload,'is_active',v_scenario.is_active,'created_at',v_scenario.created_at);
end;
$$;
revoke all on function public.admin_create_simulation(uuid,text,text,text,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.admin_create_simulation(uuid,text,text,text,jsonb,boolean) to service_role;

create or replace function public.admin_set_simulation_active(p_actor_id uuid,p_scenario_id uuid,p_active boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_scenario public.simulation_scenarios;
begin
  update public.simulation_scenarios set is_active=coalesce(p_active,false),updated_at=now()
  where id=p_scenario_id returning * into v_scenario;
  if not found then raise exception 'Simulation scenario not found.' using errcode='P0002'; end if;
  insert into public.audit_logs(actor_id,action,target_type,target_id,metadata)
  values (p_actor_id,case when v_scenario.is_active then 'simulation.activated' else 'simulation.deactivated' end,
    'simulation_scenario',v_scenario.id::text,'{}'::jsonb);
  return jsonb_build_object('id',v_scenario.id,'name',v_scenario.name,'scenario_type',v_scenario.scenario_type,
    'area_name',v_scenario.area_name,'is_active',v_scenario.is_active,'created_at',v_scenario.created_at);
end;
$$;
revoke all on function public.admin_set_simulation_active(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.admin_set_simulation_active(uuid,uuid,boolean) to service_role;

commit;

CREATE OR REPLACE FUNCTION public.admin_delete_simulation(
  p_actor_id uuid,
  p_scenario_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_scenario public.simulation_scenarios;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_actor_id AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Administrator access is required.'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.simulation_scenarios
  WHERE id = p_scenario_id
  RETURNING * INTO v_scenario;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Simulation scenario not found.'
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.audit_logs(actor_id, action, target_type, target_id, metadata)
  VALUES (
    p_actor_id,
    'simulation.deleted',
    'simulation_scenario',
    v_scenario.id::text,
    jsonb_build_object(
      'name', v_scenario.name,
      'scenario_type', v_scenario.scenario_type,
      'area_name', v_scenario.area_name,
      'was_active', v_scenario.is_active
    )
  );

  RETURN jsonb_build_object(
    'id', v_scenario.id,
    'name', v_scenario.name,
    'scenario_type', v_scenario.scenario_type,
    'area_name', v_scenario.area_name,
    'deleted', true
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_delete_simulation(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_simulation(uuid, uuid)
  TO service_role;

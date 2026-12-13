-- Tighten privileged Admin RPCs and make report moderation metadata complete.
CREATE OR REPLACE FUNCTION public.admin_moderate_report(
  p_report_id uuid,
  p_actor_id uuid,
  p_action text,
  p_note text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_status text;
  v_note text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_note IS NOT NULL AND length(p_note) > 500 THEN
    RAISE EXCEPTION 'Moderation note must be 500 characters or fewer.' USING ERRCODE = '22023';
  END IF;
  v_note := nullif(btrim(p_note), '');
  v_status := CASE p_action
    WHEN 'approve' THEN 'approved'
    WHEN 'reject' THEN 'rejected'
    WHEN 'clear' THEN 'cleared'
    ELSE NULL
  END;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Unsupported moderation action.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.reports
  SET status = v_status,
      moderated_at = now(),
      moderation_note = v_note,
      moderated_by = p_actor_id
  WHERE id = p_report_id AND coalesce(is_demo, false) = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Real report not found.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.moderation_actions(report_id, actor_id, action, note)
  VALUES (p_report_id, p_actor_id, p_action, v_note);

  INSERT INTO public.audit_logs(actor_id, action, target_type, target_id, metadata)
  VALUES (p_actor_id, 'report.' || p_action, 'report', p_report_id::text, jsonb_build_object('note', v_note));

  RETURN v_status;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_create_simulation(
  p_actor_id uuid,
  p_name text,
  p_scenario_type text,
  p_area_name text,
  p_payload jsonb,
  p_active boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_scenario public.simulation_scenarios;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;
  IF p_scenario_type NOT IN ('fake_rain', 'high_tide', 'waterlogging') THEN
    RAISE EXCEPTION 'Unsupported simulation scenario type.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.simulation_scenarios(name, scenario_type, area_name, payload, is_active, created_by)
  VALUES (btrim(p_name), p_scenario_type, btrim(p_area_name), coalesce(p_payload, '{}'::jsonb), coalesce(p_active, false), p_actor_id)
  RETURNING * INTO v_scenario;

  INSERT INTO public.audit_logs(actor_id, action, target_type, target_id, metadata)
  VALUES (p_actor_id, 'simulation.created', 'simulation_scenario', v_scenario.id::text,
    jsonb_build_object('scenario_type', v_scenario.scenario_type, 'area_name', v_scenario.area_name, 'is_active', v_scenario.is_active));

  RETURN jsonb_build_object('id', v_scenario.id, 'name', v_scenario.name, 'scenario_type', v_scenario.scenario_type,
    'area_name', v_scenario.area_name, 'payload', v_scenario.payload, 'is_active', v_scenario.is_active, 'created_at', v_scenario.created_at);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_simulation_active(
  p_actor_id uuid,
  p_scenario_id uuid,
  p_active boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_scenario public.simulation_scenarios;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_actor_id AND role = 'admin') THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.simulation_scenarios
  SET is_active = coalesce(p_active, false), updated_at = now()
  WHERE id = p_scenario_id
  RETURNING * INTO v_scenario;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Simulation scenario not found.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.audit_logs(actor_id, action, target_type, target_id, metadata)
  VALUES (p_actor_id, CASE WHEN v_scenario.is_active THEN 'simulation.activated' ELSE 'simulation.deactivated' END,
    'simulation_scenario', v_scenario.id::text, '{}'::jsonb);

  RETURN jsonb_build_object('id', v_scenario.id, 'name', v_scenario.name, 'scenario_type', v_scenario.scenario_type,
    'area_name', v_scenario.area_name, 'is_active', v_scenario.is_active, 'created_at', v_scenario.created_at);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_moderate_report(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_create_simulation(uuid, text, text, text, jsonb, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_set_simulation_active(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_moderate_report(uuid, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_create_simulation(uuid, text, text, text, jsonb, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_simulation_active(uuid, uuid, boolean) TO service_role;

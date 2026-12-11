-- Add indexes to uncovered foreign-key columns flagged by Supabase performance advisors.
-- This is additive and does not alter existing rows or application semantics.
begin;
create index if not exists marine_observations_area_id_idx on public.marine_observations(area_id);
create index if not exists moderation_actions_actor_id_idx on public.moderation_actions(actor_id);
create index if not exists predictions_area_id_idx on public.predictions(area_id);
create index if not exists reports_moderated_by_idx on public.reports(moderated_by);
create index if not exists simulation_scenarios_created_by_idx on public.simulation_scenarios(created_by);
create index if not exists verified_places_created_by_idx on public.verified_places(created_by);
create index if not exists weather_observations_area_id_idx on public.weather_observations(area_id);
commit;

import { getAdminClient, getUserClient } from '../lib/supabase.js';

export function createPhase6Service({ adminClientFor = getAdminClient, userClientFor = getUserClient } = {}) {
  return {
    async listPlaces({ type }) {
      let query = adminClientFor().from('verified_places')
        .select('id,name,type,latitude,longitude,address,contact,source_name,source_url,last_verified_at')
        .eq('is_verified', true).order('last_verified_at', { ascending: false }).limit(500);
      if (type) query = query.eq('type', type);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },

    async createSosDemo({ token, userId, latitude, longitude, message }) {
      const client = userClientFor(token);
      const { data, error } = await client.from('sos_demo_events')
        .insert({ user_id: userId, latitude, longitude, message, simulated_status: 'simulated' })
        .select('id,latitude,longitude,message,simulated_status,created_at').single();
      if (error) throw error;
      return data;
    },

    async getAdminOverview() {
      const admin = adminClientFor();
      const [reports, places, simulations, verifications] = await Promise.all([
        admin.from('reports').select('id,status,is_demo,observed_at', { count: 'exact' }).eq('is_demo', false).limit(1000),
        admin.from('verified_places').select('id', { count: 'exact', head: true }).eq('is_verified', true),
        admin.from('simulation_scenarios').select('id,name,scenario_type,area_name,is_active,created_at').order('created_at', { ascending: false }).limit(100),
        admin.from('report_verifications').select('vote').limit(5000),
      ]);
      for (const result of [reports, places, simulations, verifications]) if (result.error) throw result.error;
      const rows = reports.data ?? [];
      const counts = { active: 0, approved: 0, expired: 0, cleared: 0, rejected: 0 };
      for (const row of rows) if (row.status in counts) counts[row.status] += 1;
      const votes = { confirm: 0, cleared: 0, incorrect: 0 };
      for (const row of verifications.data ?? []) if (row.vote in votes) votes[row.vote] += 1;
      return {
        generated_at: new Date().toISOString(),
        real_reports_only: true,
        report_counts: counts,
        total_real_reports: rows.length,
        verified_places: places.count ?? 0,
        confirmations: votes,
        simulations: simulations.data ?? [],
        note: 'Aggregates exclude reports marked is_demo. These are operational counts, not a measure of area-wide flood coverage.',
      };
    },

    async moderate({ actorId, reportId, action, note }) {
      const admin = adminClientFor();
      const status = { approve: 'approved', reject: 'rejected', clear: 'cleared' }[action];
      if (!status) {
        const error = new Error('Action must be approve, reject, or clear.');
        error.status = 400;
        throw error;
      }
      const { data: report, error: readError } = await admin.from('reports')
        .select('id,status,is_demo').eq('id', reportId).maybeSingle();
      if (readError) throw readError;
      if (!report) {
        const error = new Error('Report not found.');
        error.status = 404;
        throw error;
      }
      if (report.is_demo) {
        const error = new Error('Demo reports cannot be moderated as real public reports.');
        error.status = 409;
        throw error;
      }
      const { error: updateError } = await admin.from('reports').update({ status }).eq('id', reportId);
      if (updateError) throw updateError;
      const { error: actionError } = await admin.from('moderation_actions')
        .insert({ report_id: reportId, actor_id: actorId, action, note: note || null });
      if (actionError) throw actionError;
      const { error: auditError } = await admin.from('audit_logs')
        .insert({ actor_id: actorId, action: `report.${action}`, target_type: 'report', target_id: reportId, metadata: { note: note || null } });
      if (auditError) throw auditError;
      return { report_id: reportId, status };
    },

    async setSimulation({ actorId, name, scenarioType, areaName, payload, active }) {
      const admin = adminClientFor();
      const allowed = ['fake_rain', 'high_tide', 'waterlogging'];
      if (!allowed.includes(scenarioType)) {
        const error = new Error('Unsupported simulation scenario type.');
        error.status = 400;
        throw error;
      }
      const row = { name, scenario_type: scenarioType, area_name: areaName, payload: payload ?? {}, is_active: Boolean(active), created_by: actorId };
      const { data, error } = await admin.from('simulation_scenarios').insert(row)
        .select('id,name,scenario_type,area_name,payload,is_active,created_at').single();
      if (error) throw error;
      await admin.from('audit_logs').insert({
        actor_id: actorId, action: 'simulation.created', target_type: 'simulation_scenario',
        target_id: data.id, metadata: { scenario_type: scenarioType, area_name: areaName, is_active: Boolean(active) },
      });
      return data;
    },
  };
}

export const phase6Service = createPhase6Service();

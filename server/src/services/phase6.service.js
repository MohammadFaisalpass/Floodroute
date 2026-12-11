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
      const countReports = (statuses) => {
        let query = admin.from('reports').select('id', { count: 'exact', head: true }).eq('is_demo', false);
        if (statuses) query = query.in('status', statuses);
        return query;
      };
      const countVotes = (vote) => admin.from('report_verifications')
        .select('id', { count: 'exact', head: true }).eq('vote', vote);

      const [
        total, active, approved, expired, cleared, rejected, places,
        simulations, confirms, voteCleared, incorrect,
      ] = await Promise.all([
        countReports(null),
        countReports(['active', 'approved']),
        countReports(['approved']),
        countReports(['expired']),
        countReports(['cleared']),
        countReports(['rejected']),
        admin.from('verified_places').select('id', { count: 'exact', head: true }).eq('is_verified', true),
        admin.from('simulation_scenarios').select('id,name,scenario_type,area_name,is_active,created_at').order('created_at', { ascending: false }).limit(100),
        countVotes('confirm'),
        countVotes('cleared'),
        countVotes('incorrect'),
      ]);
      for (const result of [total, active, approved, expired, cleared, rejected, places, simulations, confirms, voteCleared, incorrect]) {
        if (result.error) throw result.error;
      }

      return {
        generated_at: new Date().toISOString(),
        real_reports_only: true,
        report_counts: {
          active: active.count ?? 0,
          approved: approved.count ?? 0,
          expired: expired.count ?? 0,
          cleared: cleared.count ?? 0,
          rejected: rejected.count ?? 0,
        },
        total_real_reports: total.count ?? 0,
        verified_places: places.count ?? 0,
        confirmations: {
          confirm: confirms.count ?? 0,
          cleared: voteCleared.count ?? 0,
          incorrect: incorrect.count ?? 0,
        },
        simulations: simulations.data ?? [],
        note: 'Exact database counts exclude reports marked is_demo. These are operational counts, not a measure of area-wide flood coverage.',
      };
    },

    async getModerationQueue() {
      const { data, error } = await adminClientFor().from('reports')
        .select('id,latitude,longitude,depth_category,status,observed_at,is_demo')
        .eq('is_demo', false).in('status', ['active', 'approved'])
        .order('observed_at', { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []).filter((row) => !row.is_demo);
    },

    async setSimulationActive({ actorId, scenarioId, active }) {
      const admin = adminClientFor();
      const { data, error } = await admin.from('simulation_scenarios')
        .update({ is_active: Boolean(active), updated_at: new Date().toISOString() })
        .eq('id', scenarioId)
        .select('id,name,scenario_type,area_name,is_active,created_at').maybeSingle();
      if (error) throw error;
      if (!data) {
        const missing = new Error('Simulation scenario not found.');
        missing.status = 404;
        throw missing;
      }
      const { error: auditError } = await admin.from('audit_logs').insert({
        actor_id: actorId, action: active ? 'simulation.activated' : 'simulation.deactivated',
        target_type: 'simulation_scenario', target_id: scenarioId, metadata: {},
      });
      if (auditError) throw auditError;
      return data;
    },

    async getAdminHeatmap() {
      const { data, error } = await adminClientFor().from('reports')
        .select('latitude,longitude,status').eq('is_demo', false).limit(5000);
      if (error) throw error;
      const buckets = new Map();
      for (const row of data ?? []) {
        const lat = Math.round(row.latitude * 20) / 20;
        const lng = Math.round(row.longitude * 20) / 20;
        const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
        const item = buckets.get(key) ?? { latitude: lat, longitude: lng, total: 0, active: 0, cleared: 0, expired: 0 };
        item.total += 1;
        const bucketStatus = row.status === 'approved' ? 'active' : row.status;
        if (bucketStatus in item) item[bucketStatus] += 1;
        buckets.set(key, item);
      }
      return { generated_at: new Date().toISOString(), real_reports_only: true, cells: [...buckets.values()], note: 'Approximate report-density cells, not a complete flood-extent map.' };
    },

    async getAdminTrends() {
      const since = new Date(Date.now() - 14 * 86400000).toISOString();
      const { data, error } = await adminClientFor().from('reports')
        .select('status,observed_at').eq('is_demo', false).gte('observed_at', since).limit(5000);
      if (error) throw error;
      const days = new Map();
      for (const row of data ?? []) {
        const day = String(row.observed_at).slice(0, 10);
        const item = days.get(day) ?? { date: day, total: 0, active: 0, expired: 0, cleared: 0 };
        item.total += 1;
        const bucketStatus = row.status === 'approved' ? 'active' : row.status;
        if (bucketStatus in item) item[bucketStatus] += 1;
        days.set(day, item);
      }
      return { generated_at: new Date().toISOString(), real_reports_only: true, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)) };
    },

    async createVerifiedPlace({ actorId, place }) {
      const admin = adminClientFor();
      const row = {
        name: place.name.trim(), type: place.type, latitude: Number(place.latitude), longitude: Number(place.longitude),
        address: place.address || null, contact: place.contact || null, source_name: place.source_name.trim(),
        source_url: place.source_url || null, last_verified_at: place.last_verified_at, is_verified: true, created_by: actorId,
      };
      const { data, error } = await admin.from('verified_places').insert(row)
        .select('id,name,type,latitude,longitude,address,contact,source_name,source_url,last_verified_at,is_verified').single();
      if (error) throw error;
      const { error: auditError } = await admin.from('audit_logs').insert({
        actor_id: actorId, action: 'place.verified', target_type: 'verified_place', target_id: data.id,
        metadata: { type: data.type, source_name: data.source_name },
      });
      if (auditError) throw auditError;
      return data;
    },

    async moderate({ actorId, reportId, action, note }) {
      const allowed = ['approve', 'reject', 'clear'];
      if (!allowed.includes(action)) {
        const error = new Error('Action must be approve, reject, or clear.');
        error.status = 400;
        throw error;
      }
      const { data, error } = await adminClientFor().rpc('admin_moderate_report', {
        p_report_id: reportId, p_actor_id: actorId, p_action: action, p_note: note || null,
      });
      if (error) {
        if (error.code === 'P0002') { error.status = 404; error.message = 'Real report not found.'; }
        throw error;
      }
      return { report_id: reportId, status: data };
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

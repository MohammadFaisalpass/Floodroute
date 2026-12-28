import test from 'node:test';
import assert from 'node:assert/strict';
import { createPhase6Service } from '../src/services/phase6.service.js';

test('createVerifiedPlace uses the atomic database RPC and forwards normalized fields', async () => {
  let call;
  const service = createPhase6Service({
    adminClientFor: () => ({
      rpc: async (name, args) => {
        call = { name, args };
        return { data: { id: 'place-1', name: args.p_name, is_verified: true }, error: null };
      },
    }),
  });

  const result = await service.createVerifiedPlace({
    actorId: 'admin-1',
    place: {
      name: '  Public Hospital  ', type: 'hospital', latitude: '22.3', longitude: '91.8',
      address: '', contact: '', source_name: '  DGHS Registry  ', source_url: '',
      last_verified_at: '2026-12-11T12:00:00Z',
    },
  });

  assert.equal(call.name, 'admin_create_verified_place');
  assert.equal(call.args.p_actor_id, 'admin-1');
  assert.equal(call.args.p_name, 'Public Hospital');
  assert.equal(call.args.p_latitude, 22.3);
  assert.equal(call.args.p_source_name, 'DGHS Registry');
  assert.equal(call.args.p_address, null);
  assert.equal(result.is_verified, true);
});

test('setSimulationActive uses the atomic RPC and maps missing scenario to 404', async () => {
  const service = createPhase6Service({
    adminClientFor: () => ({
      rpc: async (name, args) => {
        assert.equal(name, 'admin_set_simulation_active');
        assert.equal(args.p_active, true);
        return { data: null, error: { code: 'P0002', message: 'missing' } };
      },
    }),
  });

  await assert.rejects(
    service.setSimulationActive({ actorId: 'admin-1', scenarioId: 'missing', active: true }),
    (error) => error.status === 404 && /not found/i.test(error.message),
  );
});

test('deleteSimulation permanently deletes through the privileged RPC and maps missing rows to 404', async () => {
  let call;
  const service = createPhase6Service({
    adminClientFor: () => ({
      rpc: async (name, args) => {
        call = { name, args };
        return { data: { id: 'scenario-1', deleted: true }, error: null };
      },
    }),
  });

  const result = await service.deleteSimulation({ actorId: 'admin-1', scenarioId: 'scenario-1' });
  assert.equal(call.name, 'admin_delete_simulation');
  assert.equal(call.args.p_actor_id, 'admin-1');
  assert.equal(call.args.p_scenario_id, 'scenario-1');
  assert.equal(result.deleted, true);

  const missingService = createPhase6Service({
    adminClientFor: () => ({
      rpc: async () => ({ data: null, error: { code: 'P0002', message: 'missing' } }),
    }),
  });
  await assert.rejects(
    missingService.deleteSimulation({ actorId: 'admin-1', scenarioId: 'missing' }),
    (error) => error.status === 404 && /not found/i.test(error.message),
  );
});


test('deleteReport calls the audited privileged RPC and maps missing reports to 404', async () => {
  let call;
  const service = createPhase6Service({
    adminClientFor: () => ({
      rpc: async (name, args) => {
        call = { name, args };
        return { data: { id: 'report-1', deleted: true }, error: null };
      },
    }),
  });
  const result = await service.deleteReport({ actorId: 'admin-1', reportId: 'report-1' });
  assert.equal(call.name, 'admin_delete_report');
  assert.equal(call.args.p_actor_id, 'admin-1');
  assert.equal(call.args.p_report_id, 'report-1');
  assert.equal(result.deleted, true);

  const missingService = createPhase6Service({
    adminClientFor: () => ({ rpc: async () => ({ data: null, error: { code: 'P0002', message: 'missing' } }) }),
  });
  await assert.rejects(
    missingService.deleteReport({ actorId: 'admin-1', reportId: 'missing' }),
    (error) => error.status === 404 && /not found/i.test(error.message),
  );
});

test('setSimulation uses the atomic RPC for supported simulation types', async () => {
  let call;
  const service = createPhase6Service({
    adminClientFor: () => ({
      rpc: async (name, args) => {
        call = { name, args };
        return { data: { id: 'scenario-1', is_active: true }, error: null };
      },
    }),
  });

  const result = await service.setSimulation({
    actorId: 'admin-1', name: 'Heavy rain demo', scenarioType: 'fake_rain',
    areaName: 'Chattogram', payload: { rainfall_mm: 80 }, active: true,
  });

  assert.equal(call.name, 'admin_create_simulation');
  assert.equal(call.args.p_scenario_type, 'fake_rain');
  assert.equal(call.args.p_payload.rainfall_mm, 80);
  assert.equal(result.id, 'scenario-1');
});

test('setSimulation rejects unsupported scenario types without a database call', async () => {
  let called = false;
  const service = createPhase6Service({
    adminClientFor: () => ({ rpc: async () => { called = true; return { data: null, error: null }; } }),
  });

  await assert.rejects(
    service.setSimulation({ actorId: 'admin-1', name: 'bad', scenarioType: 'storm', areaName: 'X' }),
    (error) => error.status === 400,
  );
  assert.equal(called, false);
});

test('createSosDemo writes through the user-scoped client, not the admin client', async () => {
  let tokenSeen;
  let inserted;
  const service = createPhase6Service({
    adminClientFor: () => { throw new Error('admin client must not be used for SOS'); },
    userClientFor: (token) => {
      tokenSeen = token;
      return {
        from: (table) => ({
          insert: (row) => {
            inserted = { table, row };
            return { select: () => ({ single: async () => ({ data: { id: 'sos-1' }, error: null }) }) };
          },
        }),
      };
    },
  });

  const result = await service.createSosDemo({
    token: 'user-jwt', userId: 'user-1', latitude: 22.3, longitude: 91.8, message: 'demo',
  });

  assert.equal(tokenSeen, 'user-jwt');
  assert.equal(inserted.table, 'sos_demo_events');
  assert.equal(inserted.row.user_id, 'user-1');
  assert.equal(inserted.row.simulated_status, 'simulated');
  assert.equal(result.id, 'sos-1');
});

test('listActiveSimulations returns only active, public-safe scenario fields', async () => {
  const calls = [];
  const rows = [{ id: 'sim-1', name: 'Rain drill', scenario_type: 'fake_rain', area_name: 'Chattogram', payload: { rainfall_mm_per_hour: 35 }, is_active: true }];
  const service = createPhase6Service({
    adminClientFor: () => ({
      from: (table) => {
        calls.push(['from', table]);
        const query = {
          select(fields) { calls.push(['select', fields]); return query; },
          eq(field, value) { calls.push(['eq', field, value]); return query; },
          order(field, options) { calls.push(['order', field, options]); return query; },
          limit(value) { calls.push(['limit', value]); return Promise.resolve({ data: rows, error: null }); },
        };
        return query;
      },
    }),
  });
  const result = await service.listActiveSimulations();
  assert.deepEqual(result, rows);
  assert.ok(calls.some(([method, field, value]) => method === 'eq' && field === 'is_active' && value === true));
});

test('listActiveSimulations promotes valid payload coordinates for map rendering', async () => {
  const rows = [
    { id: 'sim-coords', name: 'Chattogram drill', scenario_type: 'fake_rain', area_name: 'Chattogram', payload: { latitude: 22.3569, longitude: 91.7832 }, is_active: true },
    { id: 'sim-no-coords', name: 'Legacy drill', scenario_type: 'high_tide', area_name: 'Dhaka', payload: {}, is_active: true },
    { id: 'sim-invalid-coords', name: 'Invalid drill', scenario_type: 'waterlogging', area_name: 'Dhaka', payload: { latitude: 999, longitude: 91 }, is_active: true },
  ];
  const service = createPhase6Service({
    adminClientFor: () => ({
      from: () => ({
        select() { return this; },
        eq() { return this; },
        order() { return this; },
        limit: async () => ({ data: rows, error: null }),
      }),
    }),
  });

  const result = await service.listActiveSimulations();
  assert.equal(result[0].latitude, 22.3569);
  assert.equal(result[0].longitude, 91.7832);
  assert.equal('latitude' in result[1], false);
  assert.equal('longitude' in result[2], false);
});

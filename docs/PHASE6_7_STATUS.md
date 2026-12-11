# FloodRoute Phase 6–7 delivery status

Branch: `phase6-7-pilot`

## Implemented in this branch

### Existing foundations retained
- OSRM route alternatives, geometry and flood-report matching/risk ranking are already present in the route service and Routes page.
- Supabase Broadcast refresh hints and a 60-second polling fallback already exist for map reports.
- The existing route planner already shows travel mode, route comparison and reported hazards. It must remain advisory: lower reported risk is not a safety guarantee.

### New Phase 6/7 code
- Verified-place directory endpoint: `GET /api/places?type=shelter|hospital`; it filters strictly to `is_verified=true` and returns source and last verification metadata.
- Authenticated SOS demo endpoint: `POST /api/sos/simulate`; it writes a private demo record only and explicitly confirms that no emergency service, email or SMS was contacted.
- Admin authorization middleware checks `profiles.role='admin'` in the database for every protected request. Client route visibility is not authorization.
- Admin endpoints provide real-report overview, approximate report-density cells, 14-day trends, moderation, verified-place curation and isolated simulation creation.
- Moderation uses a service-role-only SQL function to update the report and append moderation/audit records in one transaction.
- Simulation scenarios are stored separately in `simulation_scenarios`; they do not create or modify public reports.
- Report creation accepts an `Idempotency-Key`; the database unique index and server replay lookup prevent duplicate inserts for repeated offline sync attempts by the same user.
- IndexedDB offline report drafts persist text and photo blobs and display pending/synced/failed states. Drafts sync after reconnection with the same key.
- Exact-viewport public nearby-report snapshots are cached in IndexedDB (bounded to ten snapshots). Offline fallback is marked stale and explicitly warns that routes cannot be considered live.
- PWA manifest, icon, production service worker and offline banner are included. The worker caches the app shell/static assets but does not cache auth, routes, API responses or map tiles.

## Database migrations

The previously missing Phase 3 migration has now been reconstructed from `docs/PHASE3.md` and the active API contract:
`supabase/migrations/20261114000000_phase3_lifecycle_map.sql`

Phase 5 hardening is checked in as:
`supabase/migrations/20261205000000_phase5_hardening.sql`

Phase 6/7 migration:
`supabase/migrations/20261211000000_phase6_verified_places_admin_sos_simulation.sql`

It is additive and preserves existing report rows. It adds an idempotency column/index and the verified places, moderation, SOS demo, simulation and audit tables. It also adds database-backed admin role checking and an atomic moderation function.

**Do not run this migration yet unless all prerequisite migrations have been applied and verified.** It has a preflight guard requiring:
- `public.reports`, `public.profiles`, and Phase 3 `public.public_reports`
- Phase 4 `public.report_verifications` and `public.reporter_trust`
- Phase 5 `public.prune_stale_forecasts(integer)`

The earlier Supabase hardening error reported that several of these objects were missing. Apply and verify Phase 3, Phase 4, Phase 5, then Phase 5 hardening in order first. Compare the reports fingerprint before and after every schema change. The operator's latest pre-check showed 9 non-demo approved reports; preserve all 9.

After prerequisites pass:
1. Back up/export the production database.
2. Apply Phase 3 → Phase 4 → Phase 5 → Phase 5 hardening → Phase 6/7 in order, checking the report fingerprint after each migration.
3. Verify the five new tables, RLS policies, `reports.idempotency_key`, unique index and admin function grants.
4. Add at least one genuinely verified facility with authoritative source evidence and a current `last_verified_at`. Do not seed guessed shelter/hospital locations.
5. Confirm the current operator's `profiles.role` is `admin` through a trusted database administrator workflow; never expose role editing to ordinary users.

## Environment variables

No new secret is required by this implementation. Existing server variables remain required:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only; never expose to Vite/client)
- `CLIENT_ORIGIN`
- optional `OSRM_BASE_URL`, `OSRM_TIMEOUT_MS`

Client:
- `VITE_API_URL` points to the deployed Express API.
- Existing Supabase public URL/anon-key Vite settings remain required for login.

## Commands

From repository root:
```bash
npm ci
npm test
npm run build
```

The server and client also expose their own `test` and `build` scripts. Use Node `>=20.19.0`.

## Not yet verified / remaining pilot gates

- This branch has not been run in a local container or against the user's Supabase project; no build/test result is claimed here.
- No authoritative shelter/hospital directory data has been supplied or inserted. Empty directory is intentional until verified records exist.
- Real-phone install, offline/reconnect, IndexedDB quota, photo persistence, duplicate retry, and slow-network checks are still required.
- The admin heatmap is a coarse report-density aggregation, not a geographic flood-extent model. Admin trend/heatmap queries are capped for pilot use and should be moved to SQL aggregate functions for scale.
- The admin UI exposes protected aggregates, report moderation actions, verified-facility curation, and simulation create/activate/deactivate controls. End-to-end tests and a live admin-role verification remain required.
- PWA caches the shell and exact-view report snapshots; offline routing and offline map tiles are deliberately not supported.
- SOS is a stored demo event only, not an emergency service.
- Public routing provider quotas/terms, backup/restore, account deletion/data retention, Supabase Storage RLS, and Vercel production deployment must be reviewed before opening a public pilot.
- Do not merge into `main` or deploy as a production release until the database prerequisites, CI, build, manual checklist and Chattogram pilot pass.

## Manual acceptance checklist

- [ ] Phase 3/4/5 + Phase 5 hardening migrations verified and report fingerprint unchanged.
- [ ] Phase 6/7 migration applied; RLS/grants/function permissions reviewed.
- [ ] Verified places endpoint returns only records with source and verification date.
- [ ] SOS demo response says no message sent; no email/SMS provider configured or invoked.
- [ ] Non-admin user receives 403 from every `/api/admin/*` endpoint, even when calling it directly.
- [ ] Admin moderation creates an audit record atomically and cannot mutate demo reports.
- [ ] Simulation scenarios remain separate from real report/map/route queries.
- [ ] Repeated idempotency key returns the original report and does not create a second row.
- [ ] Offline report draft survives reload, then syncs once after reconnect.
- [ ] Offline/old-data warning is visible; route planning is unavailable when offline.
- [ ] Install PWA on Android/iOS supported browser and test a slower connection.
- [ ] Run full CI, production build, security review, backup/restore rehearsal and Chattogram pilot.

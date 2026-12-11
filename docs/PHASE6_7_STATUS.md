# FloodRoute Phase 6–7 implementation status

Branch: `phase6-7-pilot`  
Base: `main` at `163151b484eb039a18ecc0d2a56732a84ac6484f`

## Verified existing foundations

- Route alternatives already use an OSRM adapter, route geometry, nearby public-report matching, explainable risk scoring, and mode-specific advisory text.
- Map reports already refresh through Supabase Broadcast hints with a 60-second polling fallback.
- The Places page has a map/discovery shell but deliberately does not display unverified facilities.
- The Admin page is currently a read-only analytics preview; it explicitly says moderation and role verification are not implemented.
- There is no Phase 6/7 migration in the repository tree at this baseline.

## Added in this branch

- Installable PWA manifest and app icon.
- Production-only service-worker registration.
- App-shell caching for navigation and same-origin static build assets.
- API responses, authentication, report data, route data, map tiles, and geocoding are explicitly excluded from service-worker caching.
- An offline warning that clearly says live flood reports and routing may be unavailable/outdated and must not be treated as live-safe routing.

## Blocking database/deployment work

1. The repository tree contains Phase 1, Phase 2, Phase 4 and Phase 5 migrations, but no Phase 3 lifecycle migration. Phase 3 is a prerequisite for the public report view and route-risk query path.
2. The earlier Supabase hardening error confirms that Phase 4 objects (`report_verifications`, `reporter_trust`) and the Phase 5 `prune_stale_forecasts(integer)` function are not all present in the target database. Do not apply Phase 5 hardening or Phase 6 database changes until the missing prerequisite migrations are reviewed and applied in order.
3. Existing report count observed during the operator's pre-check was 9, not the older remembered count of 7. Preserve all 9; compare the captured report fingerprint after migrations.
4. Offline report queueing must not be enabled until a server/database idempotency contract exists. Client-only retry IDs do not prevent duplicate inserts.
5. Admin endpoints must verify the authenticated Supabase user against the database role on every request; a client-side route guard is not authorization.
6. SOS simulation must remain clearly labelled and must never call email/SMS providers.

## Remaining acceptance work

- Verified places schema, admin curation workflow, source and `last_verified_at`, public verified-only read endpoint.
- Server-enforced admin middleware and moderation/dashboard/simulation endpoints with audit logging and RLS.
- Isolated simulation scenarios and aggregates that exclude simulation records from live public reports.
- Persisted SOS demo event endpoint with explicit simulation-only response.
- IndexedDB report draft queue with a database-backed idempotency key, authenticated retry, and pending/synced/failed states.
- Unit/integration tests, production build, RLS/storage review, deployment verification, phone/slow-network pilot.

## Verification status

This branch change is a PWA shell foundation only. Automated tests, production build, browser install/offline tests, Supabase migrations, and deployment have not yet been run. Do not call Phase 6 or Phase 7 complete until the remaining acceptance work and manual checks pass.

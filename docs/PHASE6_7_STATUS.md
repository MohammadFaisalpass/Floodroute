# FloodRoute Phase 6–7 delivery status

Branch: `phase6-7-pilot`
PR: https://github.com/MohammadFaisalpass/Floodroute/pull/1

## Implemented in this branch

### Existing foundations retained
- OSRM route alternatives, geometry and flood-report matching/risk ranking are present in the route service and Routes page.
- Supabase Broadcast refresh hints and a 60-second polling fallback exist for map reports.
- Route planning is advisory only; lower reported risk is not a safety guarantee.

### Phase 6/7 application features
- Verified-place directory endpoint: `GET /api/places?type=shelter|hospital`; only verified records are returned with source and last-verification metadata.
- Authenticated SOS simulation: `POST /api/sos/simulate`; stores a private demo event and explicitly confirms that no emergency service, email or SMS was contacted.
- Admin authorization checks `profiles.role='admin'` in the database on every protected request.
- Admin overview, report-density cells, 14-day trends, moderation, verified-place curation and isolated simulation controls.
- Dedicated `/admin/login` entry verifies the signed-in user's `profiles.role`; an existing Citizen session is denied without being signed out. `/admin` also checks the database role before rendering protected UI, while server-side authorization remains authoritative.
- Admin user management: list users, invite by email with Citizen/Admin role, promote/demote users, disable/re-enable accounts without deleting report history. Self-demotion/self-disable and disabling/demoting the last active admin are blocked; user changes write to `audit_logs`.
- Moderation, verified-place creation, and simulation create/activate/deactivate now use service-role-only SQL RPCs that write the change and its audit event atomically.
- Simulation scenarios are separate from public reports and do not contaminate live map/routing queries.
- Report creation supports `Idempotency-Key`; the unique index and replay lookup prevent duplicate offline submissions.
- IndexedDB offline report drafts preserve text/photo blobs and pending/synced/failed states.
- Exact-viewport report snapshots are cached with stale-data warnings. Offline routing and offline map tiles are deliberately unsupported.
- PWA manifest, service worker, app-shell/static caching and offline status UI are included.

## Live Supabase verification (2026-12-11)

Project: `FloodRoute` (`woiahrithujkeixjwaon`), PostgreSQL 17.11, ACTIVE_HEALTHY.

- Phase 6/7 foundation and public-data/RPC hardening are recorded in Supabase migration history.
- Public report view hardening is recorded as `secure_public_report_views_and_search_paths`.
- Atomic admin curation/simulation RPCs are recorded as `atomic_admin_curation_simulation`.
- All 14 public tables currently have RLS enabled.
- Production runtime logs showed Express rate-limit proxy-header validation errors on Vercel. A fix now trusts only one Vercel proxy hop and uses normalized client-IP keys; regression coverage is in `server/tests/proxyRateLimit.test.js`.
- Map, Routes, Dashboard, Places and Admin are now lazy-loaded route chunks to reduce the initial JavaScript bundle.
- Supabase performance-advisor foreign-key warnings were resolved with seven additive indexes in migration `20261211151016_index_uncovered_foreign_keys`; no existing rows were changed.
- `public_reports` is now `security_invoker=true`; its anonymous base-table grants are restricted to map-safe columns and its RLS policy limits rows to non-demo, non-pending/non-rejected reports observed in the 24-hour view window.
- The photo-path boolean is computed by a tightly scoped function in the non-exposed `private` schema. Anonymous clients cannot select `reports.description` or `reports.photo_path`.
- `report_verification_counts` is invoker-security and is no longer readable by anon/authenticated roles; service_role retains access.
- Lifecycle functions now have an empty, fixed search_path.
- Supabase security audit: 0 critical findings; 1 warning remains (Auth leaked-password protection is disabled). Performance advisor no longer reports unindexed foreign keys; it reports unused-index INFO notices on this low-traffic database.
- Existing reports: 9 non-demo rows preserved; 0 demo rows. Latest observation is 2026-12-06, so the live 24-hour public map currently has 0 rows. This is expected under the lifecycle filter, not a query failure.
- Storage bucket `report-photos` is private, limited to JPEG/PNG/WebP and 5 MB; existing policies restrict read/upload/delete to each user's own folder.
- Two public hospital records were inserted from the official DGHS Facility Registry, with source URLs, coordinates and verification timestamps: Chattogram 250 bed General Hospital and Chattogram Medical College Hospital. Anonymous read access was tested. No shelter records were guessed or seeded.
- Atomic admin RPCs were applied and verified: anon/authenticated cannot execute them; service_role can. All have fixed search_path.
- Added `supabase/tests/phase6_security_check.sql`; its assertions were also executed against the live project and passed.

### Migration history caveat
The live ledger contains four earlier Phase 6/7 entries plus the new `20261211151016` index migration. Several ledger versions do not match source-file timestamps, one recorded migration has no corresponding source file, and Phase 1/3/4/5 historical versions are absent even though their schema objects exist. Do not replay those migrations or insert ledger versions by hand. See `docs/MIGRATION_LEDGER_RECONCILIATION.md` for the exact ledger, known source mismatches and safe CLI repair plan.

## CI
GitHub Actions Test and Build passed for the Admin hardening branch (run 92): server/client tests and frontend production build succeeded. Vercel deployment API currently rejects new deployments with `api-deployments-free-per-day` (100/day, retry after 24 hours); Vercel commit checks also report `build-rate-limit`.

## Remaining production/pilot gates

- Assign exactly one trusted operator account the `admin` role using a database-admin workflow. Current live profiles: `hi` (`mdfaisal50501@gmail.com`) is the single Admin; `touhid` (`touhidul96bd@gmail.com`) remains Citizen. User role editing is restricted to Admin APIs.
- Confirm the intended operator account identity before changing its role.
- Add cyclone/flood shelters only after authoritative source evidence and a current verification timestamp are available.
- Enable Supabase Auth leaked-password protection in the project Auth settings.
- Run deployed Vercel API/frontend smoke tests; deployment status cannot be inferred from GitHub CI.
- Test non-admin 403 and admin moderation/verified-place/simulation endpoints end-to-end with real sessions.
- Test SOS demo response and confirm no real notification provider is called.
- Test repeated idempotency key, offline draft reload, photo persistence, reconnect sync, and duplicate prevention on a real phone.
- Rehearse backup/restore; review provider quotas/terms, data retention/account deletion, Storage policies, and Chattogram pilot procedures.
- Keep route warnings visible: reported hazards are incomplete observations, never a safety guarantee.

## Manual acceptance checklist

- [x] Phase 6/7 tables and RLS policies exist.
- [x] Public report view no longer has a critical security-definer-view finding.
- [x] Anonymous report access is limited to map-safe columns and eligible non-demo rows.
- [x] All 14 public tables have RLS enabled.
- [x] Existing 9 real reports preserved; no demo reports added.
- [x] Two verified public hospitals added from DGHS registry.
- [x] Admin place/simulation changes and audit records are atomic; service-role-only RPC grants verified.
- [x] Live database security assertion block passed.
- [x] Phase 6 service unit tests added for atomic RPC calls and user-scoped SOS writes.
- [x] Anonymous verified-place read tested.
- [x] Security-fix commit CI and frontend production build passed.
- [x] Existing `hi` account confirmed as Admin; `touhid` remains Citizen.
- [x] Dedicated admin login route and Admin user-management UI/API added to the pilot branch.
- [x] Existing Citizen sessions denied by the Admin login and dashboard UI gates; regression tests added.
- [x] Seven missing foreign-key indexes added and verified; unindexed-FK performance warnings cleared.
- [x] Vercel proxy-aware rate-limit fix and forwarded-header regression test added.
- [x] Lazy-loaded major routes to reduce initial bundle size.
- [x] GitHub Actions Test and Build passed on Admin hardening branch.
- [ ] Verify user invite, role changes, account disable and audit records with a live Admin session.
- [x] PR #2 merged to `main` after GitHub Actions Test and Build passed twice on the tested code head.
- [ ] Deploy frontend and API from current `main` after Vercel's daily deployment quota resets; run production smoke tests.
- [ ] Verified shelter records added from authoritative sources.
- [ ] SOS demo, moderation, and non-admin 403 tested end-to-end.
- [ ] Offline queue and PWA tested on real phone/reconnect.
- [ ] Vercel production smoke tests and backup/restore rehearsal completed.
- [ ] Auth leaked-password protection enabled.
- [ ] Chattogram pilot acceptance completed.

Do not merge to `main` or call this production-ready until the remaining gates above pass.

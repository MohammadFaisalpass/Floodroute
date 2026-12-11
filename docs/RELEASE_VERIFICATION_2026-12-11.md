# FloodRoute release verification — 2026-12-11

## Current source and CI

- Repository default branch: `main`.
- Current main commit checked and deployed: `a47613e588c76a523179b6fd14c85da98b9b4dd7` (documentation-only commit on top of the tested code head `f46ca3cef109bdb6f1b654888dbbabef474d875b`).
- GitHub Actions run `48811165802` (run #97), job `Test and Build`: **success**. Dependency install, tests, and frontend production build all completed successfully on code head `f46ca3c`.
- A Git push of the documentation-only `a47613e` commit triggered automatic Vercel Git production builds for both projects; both deployments reached `READY`. No manual production deployment API call was used.

## Production deployment provenance

The live aliases were automatically updated by Vercel Git integration:

- Frontend aliases `floodroute-flax.vercel.app` and `floodroute-faisal3-7f41.vercel.app` are now on deployment `dpl_8imZgsuHYn1LUUmXRRu3jiKP2wxb`, source commit `a47613e588c76a523179b6fd14c85da98b9b4dd7`, state `READY`.
- API alias `floodroute-server.vercel.app` is now on deployment `dpl_ATXSWbc8HU3UFDHdDBSy5ig7jPQk`, source commit `a47613e588c76a523179b6fd14c85da98b9b4dd7`, state `READY`.
- The frontend deployed bundle contains the dedicated `/admin/login` route and the AdminPage chunk contains the role-denial and user-management UI markers.
- Despite the current source containing `server/src/routes/admin.routes.js` and mounting it from the route index, Vercel returns edge-level 404s for nested Admin API paths. PR #3 adds a nested serverless catch-all entrypoint to address this, but it has not yet been preview-tested or merged.

## Production smoke tests

| Request | Result | Interpretation |
|---|---|---|
| `GET https://floodroute-flax.vercel.app/` | 200 | Current frontend static shell responds. |
| `GET https://floodroute-flax.vercel.app/admin/login` | 200 | SPA route fallback responds; deployed JS bundle also confirms the actual Admin login route. |
| `GET https://floodroute-server.vercel.app/api/health` | 200 | API liveness healthy; Supabase configured. |
| `GET https://floodroute-server.vercel.app/api/health/db` | 200 | Supabase database connectivity healthy. |
| `GET https://floodroute-server.vercel.app/api/admin/moderation` | 404 | Vercel edge-level 404; nested Admin API routing is still unresolved. |
| `GET https://floodroute-server.vercel.app/api/admin/users` | 404 | Vercel edge-level 404; nested Admin API routing is still unresolved. |

The supported health paths are under `/api/health`; root `/health` is not the health route and should not be used for smoke checks.

## Supabase verification

- 14/14 public tables have RLS enabled.
- Security advisor: 0 critical findings; one warning remains — Auth leaked-password protection is disabled.
- Performance advisor: no unindexed-foreign-key warnings; 29 unused-index INFO findings remain. Do not drop indexes solely from this low-traffic pilot snapshot.
- Live migration ledger currently has five entries, including `20261211151016_index_uncovered_foreign_keys`.
- Historical Phase 1/3/4/5 entries remain absent or version-mismatched. No historical migration was replayed and no ledger version was fabricated. See `docs/MIGRATION_LEDGER_RECONCILIATION.md`.

## Admin end-to-end verification status

Not yet possible end-to-end: the current production frontend contains the Admin login route, but Vercel returns 404 for Admin API paths. Therefore report moderation, invite, role changes, disable/re-enable, audit entries, and Citizen 403 checks cannot yet be performed through production.

After deployment, test with real sessions:
1. Admin login and Admin dashboard.
2. Report moderation read and approve/reject/clear.
3. User invitation, promote/demote, disable/re-enable and audit log entries.
4. A signed-in Citizen receives 403 on Admin endpoints.
5. A signed-out request receives 401.

No user password or session token was accessed or requested during this verification.

## Remaining release blockers

1. Vercel deployment API still rejects manual preview creation with `402 api-deployments-free-per-day` and `retryAfter=86400`. The Git-integrated production deployments did succeed; do not use the manual API until quota resets.
2. Vercel's production Admin API routes still return 404. PR #3 (`fix-vercel-admin-api-routing`) adds `server/api/admin/[...path].js`; CI and preview verification are still pending, so it has not been merged.
3. Supabase Auth leaked-password protection must be enabled manually in Dashboard → Authentication → Password Security (label may vary).
4. Historical migration ledger reconciliation remains a reviewed CLI repair task; exact original SQL for all mismatched entries was not available through the connected migration interface.
5. Admin role-gated workflows need real-session end-to-end testing after nested API routing is fixed and deployed. A Citizen access token was not available, so a live 403 was not claimed.

**Release decision: NOT COMPLETE.** Frontend and API deployments are READY from current `main`, and health checks pass, but Admin API paths return 404. Real-session Admin workflows remain unverified.

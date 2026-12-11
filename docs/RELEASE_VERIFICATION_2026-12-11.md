# FloodRoute release verification — 2026-12-11

## Current source and CI

- Repository default branch: `main`.
- Current main commit checked: `f46ca3cef109bdb6f1b654888dbbabef474d875b`.
- GitHub Actions run `48811165802` (run #97), job `Test and Build`: **success**. Dependency install, tests, and frontend production build all completed successfully.
- GitHub status contexts still show Vercel build-rate-limit failures. No production deployment was started from this verification pass.

## Production deployment provenance

The live aliases still point to older production deployments:

- Frontend aliases `floodroute-flax.vercel.app` and `floodroute-faisal3-7f41.vercel.app` are on deployment `dpl_RiYTBvCN4g1xSBMWUr2AuxiCck6v`, source commit `f9df9c0e6191430fbaf7fc5b2a9f2d595b940768` (2026-12-06).
- API alias `floodroute-server.vercel.app` is on deployment `dpl_2tyx3bEcVe5UStieKpPa79r9Pndd`, source commit `163151b484eb039a18ecc0d2a56732a84ac6484f` (2026-12-06).
- The frontend production deployment's source `client/src/App.jsx` has no `/admin/login` route; its `AdminPage.jsx` is still the earlier read-only preview. The API production source commit has no `server/src/routes/admin.routes.js` file and its route index does not mount admin routes.

## Production smoke tests

| Request | Result | Interpretation |
|---|---|---|
| `GET https://floodroute-faisal3-7f41.vercel.app/` | 200 | Frontend static shell responds. |
| `GET https://floodroute-faisal3-7f41.vercel.app/admin/login` | 200 | SPA fallback responds; this does not prove the Admin login React route is in the deployed bundle. |
| `GET https://floodroute-server.vercel.app/api/health` | 200 | API liveness healthy; Supabase configured. |
| `GET https://floodroute-server.vercel.app/api/health/db` | 200 | Supabase database connectivity healthy. |
| `GET https://floodroute-server.vercel.app/api/admin/moderation` | 404 | Admin moderation route is not in the current production API deployment. |
| `GET https://floodroute-server.vercel.app/api/admin/users` | 404 | Admin user-management route is not in the current production API deployment. |

The supported health paths are under `/api/health`; root `/health` is not the health route and should not be used for smoke checks.

## Supabase verification

- 14/14 public tables have RLS enabled.
- Security advisor: 0 critical findings; one warning remains — Auth leaked-password protection is disabled.
- Performance advisor: no unindexed-foreign-key warnings; 29 unused-index INFO findings remain. Do not drop indexes solely from this low-traffic pilot snapshot.
- Live migration ledger currently has five entries, including `20261211151016_index_uncovered_foreign_keys`.
- Historical Phase 1/3/4/5 entries remain absent or version-mismatched. No historical migration was replayed and no ledger version was fabricated. See `docs/MIGRATION_LEDGER_RECONCILIATION.md`.

## Admin end-to-end verification status

Not yet possible against production because the production API returns 404 for Admin endpoints and production frontend is still on a commit without the dedicated Admin login route.

After deployment, test with real sessions:
1. Admin login and Admin dashboard.
2. Report moderation read and approve/reject/clear.
3. User invitation, promote/demote, disable/re-enable and audit log entries.
4. A signed-in Citizen receives 403 on Admin endpoints.
5. A signed-out request receives 401.

No user password or session token was accessed or requested during this verification.

## Remaining release blockers

1. Vercel still reports `build-rate-limit` on deployment checks. Re-check quota before attempting production deployment; deploy the exact current `main` commit to both projects only when Vercel accepts it.
2. Production API and frontend are stale and do not include the merged Admin hardening.
3. Supabase Auth leaked-password protection must be enabled manually in Dashboard → Authentication → Password Security (label may vary).
4. Historical migration ledger reconciliation remains a reviewed CLI repair task; exact original SQL for all mismatched entries was not available through the connected migration interface.
5. Admin role-gated workflows need real-session end-to-end testing after the current code is deployed.

**Release decision: NOT COMPLETE.** GitHub CI and live Supabase database checks pass, but production Admin features are not deployed or verified.

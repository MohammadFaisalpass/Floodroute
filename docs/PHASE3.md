# FloodRoute Phase 3: Live Map & Report Lifecycle

Order followed: **Backend → Frontend → Database**. The migration file is written last but must be
**applied first** when you run the app (the API reads the new view and functions).

Run this phase only after the Phase 2 checklist passes. Phase 3 builds on the Phase 2 tables.

## What was added

| Area | File | Purpose |
|---|---|---|
| Backend | `server/src/validators/nearby.validator.js` | validates `south/west/north/east`, depth/status/demo filters, `limit`, `page` |
| | `server/src/services/reportQuery.service.js` | viewport query on the safe `public_reports` view, pagination, freshness/confidence labels |
| | `server/src/lib/freshness.js`, `lifecycleConstants.js` | lifecycle rules shared by API code (live window, history window, caps) |
| | `server/src/jobs/expireReports.job.js` | calls the idempotent SQL expiry function; optional in-process scheduler |
| | `server/src/jobs/expireReports.cli.js` | run the job once: `npm run job:expire` |
| | `server/src/config/lifecycle.js` | `EXPIRY_JOB_ENABLED`, `EXPIRY_JOB_INTERVAL_MINUTES` |
| | `server/src/routes/reports.routes.js`, `controllers/reports.controller.js`, `middleware/rateLimit.js` | `GET /api/reports/nearby` + its own rate limit |
| | `server/src/routes/index.js`, `server.js`, `lib/supabase.js` | registers the reports router, starts the optional scheduler, reuses your existing Supabase config |
| | `server/src/services/report.service.js`, `validators/report.validator.js` | Phase 2 files updated for the new lifecycle states and the 3 h observation window |
| Frontend | `client/src/pages/Map.jsx` | the live map page (replaces the Phase 1 `MapPage` route) |
| | `client/src/components/MapView.jsx`, `ReportMarker.jsx`, `MapLegend.jsx`, `MapFilters.jsx`, `ReportList.jsx`, `ReportDetailPanel.jsx` | Leaflet map, markers, legend, filters, text list, detail panel |
| | `client/src/hooks/useMapReports.js` | fetching, Realtime hint, 60 s polling fallback, cleanup |
| | `client/src/lib/depth.js`, `markerSvg.js`, `pilot.js`, `api.js` | labels, marker shapes, Chattogram locations, API calls |
| | `client/src/App.jsx`, `pages/Report.jsx`, `pages/ReportDetail.jsx` | route swap and small wording/link updates |
| Database | `supabase/migrations/20261114000000_phase3_lifecycle_map.sql` | lifecycle columns/states, expiry trigger, indexes, public view, lifecycle functions, realtime trigger, pg_cron schedule |
| Seed | `scripts/seed-demo-data.js`, `scripts/lib/demoReports.js` | repeatable Chattogram demo data |
| Tests | `server/tests/*`, `client/src/**/*.test.*` | unit, route and component tests; opt-in real-database tests |

No new npm packages are needed (Leaflet, react-leaflet, supabase-js, multer and express-rate-limit came with Phase 2).

## 1. Apply the database migration

Option A (CLI): `supabase db push`. Option B: Dashboard → SQL Editor → paste
`supabase/migrations/20261114000000_phase3_lifecycle_map.sql` → Run.

Then, in the dashboard:
1. **Database → Extensions**: if the migration printed a NOTICE about `pg_cron`, enable **pg_cron**, then run section 9 of the migration again. Without it the map is still correct (see "Expiry"), but the stored status only updates when you run `npm run job:expire` or enable the in-process job.
2. **Realtime → Settings**: make sure **Allow public access** is on. Phase 3 uses a *public Broadcast channel* (`map:reports`).
3. If the SQL Editor shows an error, send it to me. Most likely causes: the Phase 2 migration was not applied first, or `realtime.send` is not available on your project (the trigger already ignores that and the map falls back to polling).

## 2. Add two scripts to `server/package.json`

```json
"job:expire": "node src/jobs/expireReports.cli.js",
"seed:demo": "node ../scripts/seed-demo-data.js"
```

## 3. Optional environment variables (`server/.env`)

```
EXPIRY_JOB_ENABLED=true          # run the expiry job inside the API process too
EXPIRY_JOB_INTERVAL_MINUTES=5
```
You can leave both out when pg_cron is enabled.

## 4. Run and test

```bash
npm run seed:demo        # from server/: creates (or refreshes) the Chattogram demo reports
npm run dev              # API (server/) and client (client/)
npm test                 # server/ and client/ test suites
npm run job:expire       # server/: run the expiry job once by hand

# Optional real-database tests (DEV project only), from server/:
RUN_RLS_TESTS=true SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... npm test
```
On Windows PowerShell set variables like this: `$env:RUN_RLS_TESTS="true"; $env:SUPABASE_URL="..."; npm test`.

Re-run `npm run seed:demo` any time the demo markers have expired: it updates the same 12 rows.
`node ../scripts/seed-demo-data.js --remove` deletes only demo rows.

## 5. API: `GET /api/reports/nearby` (public)

| Parameter | Required | Notes |
|---|---|---|
| `south`, `west`, `north`, `east` | yes | decimal degrees; south < north, west < east; at most 3° wide and tall |
| `depth` | no | comma list of `ankle,knee,waist,unknown` (default all) |
| `status` | no | comma list of `active,expired,cleared` (default `active`; `rejected` is never public) |
| `demo` | no | `include` (default), `exclude`, `only` |
| `limit` | no | 1 to 500 (default 200) |
| `page` | no | 1-based (default 1) |

Response: `{ reports, pagination: { page, limit, returned, has_more }, generated_at, live_window_hours }`.
Each report has only: `id, latitude, longitude, depth_category, observed_at, status, expires_at, is_demo,
has_photo, age_minutes, freshness, confidence`. No owner, no free text, no storage path.
The photo and description come from `GET /api/reports/:id` (signed photo URL valid for 1 hour).

Errors: 400 `validation_error` (with `details`), 429 `rate_limited`, 503 `supabase_not_configured`.

## 6. How the lifecycle works

States: **active**, **expired**, **cleared**, **rejected**.

- **Live window: 3 hours from `observed_at`.** `expires_at = observed_at + 3 h`, set by a database trigger (clients cannot set it). To change the window, edit `public.report_live_window()` in SQL **and** `LIVE_WINDOW_HOURS` in `server/src/lib/lifecycleConstants.js`.
- **Expiry never deletes.** `public.expire_stale_reports()` only changes `status` to `expired` and stamps `expired_at`. It is idempotent: running it twice in a row changes nothing the second time. pg_cron runs it every 5 minutes.
- **The map is correct even if the job is late.** The public view computes `status`: an active report past `expires_at` is shown as `expired` immediately.
- **History:** expired and cleared reports stay in the table forever (audit/analytics). Publicly they are only listed for 24 h after they were observed, and only when the visitor asks for them.
- **Cleared / rejected:** `select public.clear_report('<id>');` and `select public.reject_report('<id>', null, 'reason');` (service role / SQL editor only). The admin screen for this comes in a later phase.
- **Observation age:** because the live window is 3 h, the Phase 2 report form now accepts observations from the last 3 hours (was 24 h), since older ones would never be shown.

## 7. Design decisions you should know about

- **Realtime uses Broadcast, not a table publication.** The `reports` table stays private (it holds `user_id`), and Realtime publishes whole rows, so publishing it would expose them. Instead a database trigger sends a tiny message `{ id, status, op }` on the public channel `map:reports`. The browser reacts by re-querying the API, so access control still applies. If Realtime is off, the map polls every 60 s.
- **The public map reads a view with the anon key** (no service-role key involved). The view hides rejected reports, `user_id`, descriptions and storage paths.
- **Confidence labels are deliberately modest:** `unverified` or `photo_supported`. Nothing is ever called "verified" because there is no verification yet.
- **Demo data:** rows with `is_demo = true`, no owner, fixed IDs. Demo markers have a dashed outline, the detail panel and a page banner say "DEMO DATA", and a filter hides them. They expire like real reports so you can watch the lifecycle work.
- **No marker clustering.** Results are capped (100 by default, 500 max) and the viewport is capped at 3°, with "Show more" and a text list. Clustering can be added later if real volume needs it.

## 8. Known limitations

- Nothing here has run against a real Supabase project or in a real browser yet: the migration, `realtime.send`, pg_cron, and the opt-in integration tests are **unverified until you run them**.
- OpenStreetMap's public tile servers have a usage policy; use a tile provider for real traffic.
- Rate limiting is in-memory per server instance.
- Photo EXIF data (which can contain GPS) is still not stripped.
- Deleting a user account cascades to their reports (the foreign key from Phase 2). If you want reports kept after account deletion, change that in a later migration.
- Demo coordinates are approximate area centres, not real flood locations.

## 9. Manual verification checklist

- [ ] **Viewport and filters:** open `/map`. Pan or zoom: the count changes, and the network tab shows `nearby?south=...`. Untick "Knee deep": knee markers disappear. Tick "Include expired and cleared": faded markers appear.
- [ ] **Pagination:** `curl "http://localhost:4000/api/reports/nearby?south=22.30&west=91.75&north=22.40&east=91.88&limit=3&page=2"` returns different reports than page 1 and a `has_more` flag.
- [ ] **Bad input:** a viewport of `south=10&north=20...` returns 400; `status=rejected` returns 400.
- [ ] **Expiry:** in the SQL editor run `update public.reports set expires_at = now() - interval '1 minute' where id = 'de000000-0000-4000-8000-000000000001';`. Refresh the map: that report is no longer active (it is faded, and only listed with "Include expired").
- [ ] **History is kept:** `select status, count(*) from public.reports group by status;` still counts the expired rows. Run `select public.expire_stale_reports();` twice: the second result is `0`.
- [ ] **Realtime or polling:** open the map in two tabs. Submit a report from `/report` in one: it appears in the other within about a second (live updates on) or within 60 s (the page says it is polling).
- [ ] **Accessibility and labelling:** Tab to a marker, press Enter: the detail panel opens and takes focus. The legend explains every marker. Demo markers are dashed and the banner says DEMO DATA. The "List of reports in this view" gives a text alternative.
- [ ] **Seed is repeatable:** run `npm run seed:demo` twice. `select count(*) from public.reports where is_demo;` stays at 12.

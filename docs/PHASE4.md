# FloodRoute Phase 4: Trust, Risk Engine & Vehicle-Aware Routing

Order followed: **Backend -> Frontend -> Database**.

## What was added

| Area | File | Purpose |
|---|---|---|
| Backend | `server/src/services/routing/osrm.service.js` | Replaceable OSRM routing adapter with TTL cache, timeouts, graceful errors, and vehicle profile metadata |
| | `server/src/services/reportMatching.service.js` | Point-to-polyline matching (75 m threshold) with per-route report deduplication |
| | `server/src/services/routeRisk.service.js` | Explainable risk engine (depth, 60-min time decay, confirmations/disputes, reporter trust, vehicle weights) |
| | `server/src/services/routeAlternatives.service.js` | Orchestrates OSRM alternatives + report enrichment + risk scoring & ranking |
| | `server/src/validators/routes.validator.js`, `controllers/routes.controller.js`, `routes/routes.routes.js` | `GET /api/routes/alternatives` with coordinate validation and rate limiting |
| | `server/src/validators/verification.validator.js`, `services/verification.service.js`, `controllers/verifications.controller.js`, `routes/verifications.routes.js` | `POST /api/verifications` and `GET /api/verifications/report/:reportId` with duplicate & self-vote prevention |
| Frontend | `client/src/pages/Routes.jsx` | Origin/destination search, map pin selection, geolocation, mode selector, Leaflet route drawing |
| | `client/src/components/RouteComparison.jsx` | Route alternative cards with risk bands, confidence/coverage, hazard count, last report time, and explanations |
| | `client/src/components/ReportDetailPanel.jsx` | Community verification buttons (`Confirm`, `Cleared`, `Incorrect`) |
| | `client/src/lib/api.js`, `client/src/App.jsx` | API helpers and `/routes` route wiring |
| Database | `supabase/migrations/20261204000000_phase4_trust_risk_routing.sql` | `report_verifications`, `report_verification_counts` view, `reporter_trust` + trigger, `risk_engine_configs`, RLS policies |
| Tests | `server/tests/reportMatching.test.js`, `routeRisk.test.js`, `osrm.service.test.js`, `routes.routes.test.js`, `verifications.routes.test.js`, `client/src/components/RouteComparison.test.jsx` | Unit & API tests |

## Database decision notes
- **No `road_segments` / `report_road_matches` tables**: Phase 4 matches reports dynamically against OSRM GeoJSON `LineString` coordinates using a 75 m threshold, so persistent segment match tables are not needed yet.
- **No anonymous route query logging**: Anonymous `GET /api/routes/alternatives` queries are not persisted.

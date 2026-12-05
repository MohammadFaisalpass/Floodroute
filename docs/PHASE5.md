# FloodRoute Phase 5: Rain/Tide Context, Prediction & Trust

Order followed: **Backend -> Frontend -> Database**.

## What was added

| Area | File | Purpose |
|---|---|---|
| Backend | `server/src/services/weather/openMeteo.service.js` | Open-Meteo rainfall forecast adapter with 15-min cache, UTC normalization, timeouts, and 429/error handling |
| | `server/src/services/weather/marine.service.js` | Open-Meteo Marine sea-level/tide context adapter explicitly flagged `contextual_only: true` |
| | `server/src/jobs/fetchForecasts.job.js`, `fetchForecasts.cli.js` | Scheduled job & CLI (`npm run job:forecasts`) storing normalized weather & marine observations |
| | `server/src/services/prediction.service.js` | Rule-based area warning (`rules-v1.0.0`) separating observed waterlogging from predicted context; returns `insufficient_data` when data is missing |
| | `server/src/services/departureWindow.service.js` | Reproducible 2-hour departure-window estimator returning `not_enough_data` below threshold and never promising a clear road |
| | `server/src/services/trust.service.js`, `verification.service.js` | Anti-gaming trust calculation (0x raw volume, 0.2x reciprocal confirmations, 2.0x moderation rejections) and public-safe reliability tier |
| | `server/src/services/areaForecast.service.js`, `controllers/forecasts.controller.js`, `routes/forecasts.routes.js` | `GET /api/forecasts/area` endpoint |
| Frontend | `client/src/components/AreaForecast.jsx` | Rainfall & coastal tide context panel with source timestamps, validity window, and observed vs. predicted separation |
| | `client/src/components/DepartureSuggestion.jsx` | Cautious departure-window estimate with `Not enough data` fallback and `Estimate, not a guarantee` disclaimer |
| | `client/src/components/ReportDetailPanel.jsx`, `pages/Routes.jsx`, `lib/api.js` | Reporter reliability indicator and `/routes` forecast integration |
| Database | `supabase/migrations/20261204010000_phase5_weather_predictions_trust.sql` | `weather_observations`, `marine_observations`, `predictions`, `prune_stale_forecasts()`, anti-gaming `recalculate_reporter_trust()` |
| Tests | `server/tests/weather.services.test.js`, `prediction.departure.test.js`, `trust.service.test.js`, `forecasts.routes.test.js`, `client/src/components/AreaForecast.test.jsx`, `DepartureSuggestion.test.jsx` | Unit & API tests |

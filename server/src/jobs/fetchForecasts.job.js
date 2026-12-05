import { getAdminClient } from '../lib/supabase.js';
import { openMeteoWeatherService } from '../services/weather/openMeteo.service.js';
import { openMeteoMarineService } from '../services/weather/marine.service.js';
import { PILOT_AREA_METADATA } from '../services/prediction.service.js';

/**
 * Fetches normalized rainfall and coastal marine forecasts for pilot areas
 * and stores compact observation rows in weather_observations / marine_observations.
 */
export async function fetchAndStoreForecasts({
  areas = Object.values(PILOT_AREA_METADATA),
  weatherService = openMeteoWeatherService,
  marineService = openMeteoMarineService,
  clientFor = getAdminClient,
  now = () => new Date(),
} = {}) {
  const admin = clientFor();
  const weatherRows = [];
  const marineRows = [];

  for (const area of areas) {
    const [weather, marine] = await Promise.all([
      weatherService.getRainfallForecast({ lat: area.lat, lng: area.lng }),
      marineService.getMarineContext({ lat: area.lat, lng: area.lng }),
    ]);

    if (weather.available) {
      for (const h of weather.hourly.slice(0, 12)) {
        weatherRows.push({
          area_key: area.key,
          latitude: area.lat,
          longitude: area.lng,
          source: weather.source,
          fetched_at: weather.fetched_at,
          valid_for: h.valid_for,
          metric: 'precipitation_mm',
          value: h.precipitation_mm,
          unit: 'mm',
          metadata: {
            probability_pct: h.probability_pct,
            timezone: 'UTC',
          },
        });
      }
    }

    if (marine.available) {
      for (const h of marine.hourly.slice(0, 12)) {
        marineRows.push({
          area_key: area.key,
          latitude: area.lat,
          longitude: area.lng,
          source: marine.source,
          fetched_at: marine.fetched_at,
          valid_for: h.valid_for,
          metric: 'sea_level_height_msl',
          value: h.sea_level_height_m,
          unit: 'm',
          is_contextual_only: true,
          metadata: {
            wave_height_m: h.wave_height_m,
            timezone: 'UTC',
          },
        });
      }
    }
  }

  if (weatherRows.length > 0) {
    const { error } = await admin.from('weather_observations').insert(weatherRows);
    if (error) throw error;
  }

  if (marineRows.length > 0) {
    const { error } = await admin.from('marine_observations').insert(marineRows);
    if (error) throw error;
  }

  return {
    weather_inserted: weatherRows.length,
    marine_inserted: marineRows.length,
    ran_at: now().toISOString(),
  };
}

export function startForecastScheduler({
  intervalMinutes = 30,
  run = fetchAndStoreForecasts,
  logger = console,
  setIntervalFn = setInterval,
  clearIntervalFn = clearInterval,
} = {}) {
  let running = false;

  async function tick() {
    if (running) return null;
    running = true;
    try {
      const result = await run();
      logger.log(
        `[forecasts] stored ${result.weather_inserted} weather and ${result.marine_inserted} marine observation(s)`,
      );
      return result;
    } catch (err) {
      logger.error('[forecasts] job failed:', err?.message ?? err);
      return null;
    } finally {
      running = false;
    }
  }

  const handle = setIntervalFn(tick, intervalMinutes * 60_000);
  if (handle && typeof handle.unref === 'function') handle.unref();
  tick();

  return { tick, stop: () => clearIntervalFn(handle) };
}

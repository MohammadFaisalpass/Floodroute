import { config } from '../../config/env.js';

const OPEN_METEO_DEFAULT_URL = 'https://api.open-meteo.com/v1/forecast';

/**
 * Open-Meteo rainfall forecast adapter.
 * Normalizes hourly precipitation (mm), rain (mm), and probability (%) in UTC ISO-8601.
 * Caches responses in-memory and handles timeouts, 429 rate limits, and missing data gracefully.
 */
export function createOpenMeteoWeatherService({
  baseUrl = config.weather?.openMeteoUrl || OPEN_METEO_DEFAULT_URL,
  timeoutMs = config.weather?.timeoutMs || 8000,
  cacheTtlMs = config.weather?.cacheTtlMs || 15 * 60 * 1000,
  maxCacheEntries = 100,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
} = {}) {
  const cache = new Map();

  function getKey(lat, lng) {
    return `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;
  }

  function readCache(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (now() - entry.storedAt > cacheTtlMs) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  function writeCache(key, value) {
    if (cacheTtlMs <= 0) return;
    if (cache.size >= maxCacheEntries) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, { storedAt: now(), value });
  }

  return {
    sourceName: 'open-meteo-forecast',

    async getRainfallForecast({ lat, lng }) {
      const key = getKey(lat, lng);
      const cached = readCache(key);
      if (cached) {
        return { ...cached, cached: true };
      }

      const fetchedAt = new Date(now()).toISOString();

      if (typeof fetchImpl !== 'function') {
        return {
          available: false,
          source: this.sourceName,
          fetched_at: fetchedAt,
          error: 'Weather HTTP client is unavailable.',
          hourly: [],
        };
      }

      const params = new URLSearchParams({
        latitude: Number(lat).toFixed(4),
        longitude: Number(lng).toFixed(4),
        hourly: 'precipitation,rain,precipitation_probability',
        forecast_hours: '24',
        timezone: 'UTC',
      });
      const url = `${baseUrl}?${params}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      let response;
      let payload;
      try {
        response = await fetchImpl(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        payload = await response.json().catch(() => null);
      } catch (err) {
        return {
          available: false,
          source: this.sourceName,
          fetched_at: fetchedAt,
          error:
            err?.name === 'AbortError'
              ? 'Weather provider timed out.'
              : 'Weather provider is currently unreachable.',
          hourly: [],
        };
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) {
        return {
          available: false,
          source: this.sourceName,
          fetched_at: fetchedAt,
          error:
            response.status === 429
              ? 'Weather provider rate limit reached.'
              : `Weather provider returned HTTP ${response.status}.`,
          hourly: [],
        };
      }

      const times = payload?.hourly?.time;
      const precip = payload?.hourly?.precipitation;
      const rain = payload?.hourly?.rain;
      const prob = payload?.hourly?.precipitation_probability;

      if (!Array.isArray(times) || times.length === 0 || !Array.isArray(precip)) {
        return {
          available: false,
          source: this.sourceName,
          fetched_at: fetchedAt,
          error: 'Weather provider returned missing hourly precipitation data.',
          hourly: [],
        };
      }

      const hourly = times
        .map((t, idx) => {
          const validMs = new Date(t.endsWith('Z') ? t : `${t}Z`).getTime();
          if (!Number.isFinite(validMs)) return null;
          const pVal = Number(precip[idx]);
          const rVal = Array.isArray(rain) ? Number(rain[idx]) : pVal;
          const probVal = Array.isArray(prob) ? Number(prob[idx]) : null;
          return {
            valid_for: new Date(validMs).toISOString(),
            precipitation_mm: Number.isFinite(pVal) ? Math.max(0, pVal) : 0,
            rain_mm: Number.isFinite(rVal) ? Math.max(0, rVal) : 0,
            probability_pct: Number.isFinite(probVal) ? Math.max(0, Math.min(100, probVal)) : null,
            unit: 'mm',
          };
        })
        .filter(Boolean);

      if (hourly.length === 0) {
        return {
          available: false,
          source: this.sourceName,
          fetched_at: fetchedAt,
          error: 'Weather provider returned no valid forecast timestamps.',
          hourly: [],
        };
      }

      const next3hMm = hourly.slice(0, 3).reduce((sum, h) => sum + h.precipitation_mm, 0);
      const next6hMm = hourly.slice(0, 6).reduce((sum, h) => sum + h.precipitation_mm, 0);
      const next24hMm = hourly.reduce((sum, h) => sum + h.precipitation_mm, 0);
      const peakHourlyMm = Math.max(...hourly.map((h) => h.precipitation_mm));

      const result = {
        available: true,
        source: this.sourceName,
        fetched_at: fetchedAt,
        valid_from: hourly[0].valid_for,
        valid_until: hourly[hourly.length - 1].valid_for,
        unit: 'mm',
        timezone: 'UTC',
        summary: {
          next_3h_mm: Math.round(next3hMm * 10) / 10,
          next_6h_mm: Math.round(next6hMm * 10) / 10,
          next_24h_mm: Math.round(next24hMm * 10) / 10,
          peak_hourly_mm: Math.round(peakHourlyMm * 10) / 10,
        },
        hourly,
        cached: false,
      };

      writeCache(key, result);
      return result;
    },
  };
}

export const openMeteoWeatherService = createOpenMeteoWeatherService();

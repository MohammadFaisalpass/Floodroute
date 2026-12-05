import { config } from '../../config/env.js';

const OPEN_METEO_MARINE_DEFAULT_URL = 'https://marine-api.open-meteo.com/v1/marine';

/**
 * Open-Meteo Marine sea-level/tide context adapter for the coastal pilot.
 * Treated strictly as regional contextual data — never presented as street-level flood depth.
 */
export function createOpenMeteoMarineService({
  baseUrl = config.weather?.openMeteoMarineUrl || OPEN_METEO_MARINE_DEFAULT_URL,
  timeoutMs = config.weather?.timeoutMs || 8000,
  cacheTtlMs = config.weather?.cacheTtlMs || 30 * 60 * 1000,
  maxCacheEntries = 50,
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
    sourceName: 'open-meteo-marine',

    async getMarineContext({ lat, lng }) {
      const key = getKey(lat, lng);
      const cached = readCache(key);
      if (cached) return { ...cached, cached: true };

      const fetchedAt = new Date(now()).toISOString();
      const baseMeta = {
        source: this.sourceName,
        fetched_at: fetchedAt,
        contextual_only: true,
        predicts_street_depth: false,
        disclaimer:
          'Coastal sea-level height is regional marine context only and does not measure or predict street-level water depth.',
      };

      if (typeof fetchImpl !== 'function') {
        return { ...baseMeta, available: false, error: 'Marine HTTP client is unavailable.', hourly: [] };
      }

      const params = new URLSearchParams({
        latitude: Number(lat).toFixed(4),
        longitude: Number(lng).toFixed(4),
        hourly: 'sea_level_height_msl,wave_height',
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
          ...baseMeta,
          available: false,
          error:
            err?.name === 'AbortError'
              ? 'Marine provider timed out.'
              : 'Marine provider is currently unreachable.',
          hourly: [],
        };
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) {
        return {
          ...baseMeta,
          available: false,
          error: `Marine provider returned HTTP ${response.status}.`,
          hourly: [],
        };
      }

      const times = payload?.hourly?.time;
      const seaLevel = payload?.hourly?.sea_level_height_msl;
      const waveHeight = payload?.hourly?.wave_height;

      if (!Array.isArray(times) || !Array.isArray(seaLevel)) {
        return {
          ...baseMeta,
          available: false,
          error: 'No marine sea-level data available for this coordinate.',
          hourly: [],
        };
      }

      const hourly = times
        .map((t, idx) => {
          const validMs = new Date(t.endsWith('Z') ? t : `${t}Z`).getTime();
          const slVal = seaLevel[idx] === null || seaLevel[idx] === undefined ? null : Number(seaLevel[idx]);
          const whVal = Array.isArray(waveHeight) && waveHeight[idx] !== null ? Number(waveHeight[idx]) : null;
          if (!Number.isFinite(validMs) || !Number.isFinite(slVal)) return null;
          return {
            valid_for: new Date(validMs).toISOString(),
            sea_level_height_m: Math.round(slVal * 100) / 100,
            wave_height_m: Number.isFinite(whVal) ? Math.round(whVal * 100) / 100 : null,
            unit: 'm',
          };
        })
        .filter(Boolean);

      if (hourly.length === 0) {
        return {
          ...baseMeta,
          available: false,
          error: 'Marine provider returned null sea-level values for this location.',
          hourly: [],
        };
      }

      const peakSeaLevel = Math.max(...hourly.map((h) => h.sea_level_height_m));
      const currentSeaLevel = hourly[0].sea_level_height_m;

      const result = {
        ...baseMeta,
        available: true,
        valid_from: hourly[0].valid_for,
        valid_until: hourly[hourly.length - 1].valid_for,
        unit: 'm',
        timezone: 'UTC',
        summary: {
          current_sea_level_m: currentSeaLevel,
          peak_sea_level_m: peakSeaLevel,
          elevated_coastal_tide: peakSeaLevel >= 1.5,
        },
        hourly,
        cached: false,
      };

      writeCache(key, result);
      return result;
    },
  };
}

export const openMeteoMarineService = createOpenMeteoMarineService();

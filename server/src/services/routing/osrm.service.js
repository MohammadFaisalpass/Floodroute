import { config } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

/**
 * Vehicle mode definitions.
 * - car, bicycle, foot map to standard OSRM profiles (still estimates, never guarantees).
 * - rickshaw and bus are explicitly labelled experimental because OSRM does not model
 *   rickshaw-only lanes or bus turning/width/bridge restrictions.
 */
export const VEHICLE_PROFILES = Object.freeze({
  car: Object.freeze({
    mode: 'car',
    osrmProfile: 'driving',
    experimental: false,
    label: 'Car',
    advisory: 'Uses standard car routing. Flood weights are estimates, not guarantees of passability.',
  }),
  bicycle: Object.freeze({
    mode: 'bicycle',
    osrmProfile: 'cycling',
    experimental: false,
    label: 'Bicycle',
    advisory: 'Uses cycling routing. Even ankle- or knee-deep water can make cycling unsafe.',
  }),
  foot: Object.freeze({
    mode: 'foot',
    osrmProfile: 'foot',
    experimental: false,
    label: 'On foot',
    advisory: 'Uses pedestrian routing. Flooded streets can hide open drains, manholes, or strong currents.',
  }),
  rickshaw: Object.freeze({
    mode: 'rickshaw',
    osrmProfile: 'cycling',
    experimental: true,
    label: 'Rickshaw',
    advisory:
      'Experimental mode: approximates geometry with a cycling profile. Rickshaw-specific road restrictions and clearance are not validated.',
  }),
  bus: Object.freeze({
    mode: 'bus',
    osrmProfile: 'driving',
    experimental: true,
    label: 'Bus',
    advisory:
      'Experimental mode: approximates geometry with a car driving profile. Bus-specific road width, height, and turn restrictions are not validated.',
  }),
});

export const SUPPORTED_MODES = Object.freeze(Object.keys(VEHICLE_PROFILES));

function normalizeOsrmRoute(route, index, profile) {
  return {
    id: `alt-${index + 1}`,
    geometry: route.geometry,
    distance_m: Math.round(route.distance ?? 0),
    duration_s: Math.round(route.duration ?? 0),
    summary: route.legs?.map((leg) => leg.summary).filter(Boolean).join(' → ') || `Alternative ${index + 1}`,
    provider: 'osrm',
    profile,
  };
}

/**
 * Creates a replaceable routing-provider adapter backed by OSRM.
 * Any future provider (Valhalla, GraphHopper, custom) can implement the same
 * `getRouteAlternatives({ origin, destination, mode })` contract.
 */
export function createOsrmRoutingAdapter({
  baseUrl = config.osrm.baseUrl,
  timeoutMs = config.osrm.timeoutMs,
  cacheTtlMs = config.osrm.cacheTtlMs,
  maxCacheEntries = 200,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
} = {}) {
  const cache = new Map();

  function cacheKey(origin, destination, osrmProfile) {
    return [
      osrmProfile,
      origin.lat.toFixed(5),
      origin.lng.toFixed(5),
      destination.lat.toFixed(5),
      destination.lng.toFixed(5),
    ].join(':');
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
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(key, { storedAt: now(), value });
  }

  return {
    providerName: 'osrm',

    async getRouteAlternatives({ origin, destination, mode = 'car' }) {
      const modeMeta = VEHICLE_PROFILES[mode];
      if (!modeMeta) {
        throw new AppError(400, 'invalid_mode', `Unsupported travel mode "${mode}".`);
      }

      if (typeof fetchImpl !== 'function') {
        throw new AppError(503, 'routing_provider_unavailable', 'Routing HTTP client is unavailable.');
      }

      const key = cacheKey(origin, destination, modeMeta.osrmProfile);
      const cached = readCache(key);
      if (cached) {
        return {
          ...cached,
          mode_info: modeMeta,
          cached: true,
        };
      }

      const coords = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
      const url = `${baseUrl}/route/v1/${modeMeta.osrmProfile}/${coords}?alternatives=true&overview=full&geometries=geojson&steps=false`;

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
        if (err?.name === 'AbortError') {
          throw new AppError(
            503,
            'routing_provider_unavailable',
            'The routing service timed out. Please try again in a moment.',
          );
        }
        throw new AppError(
          503,
          'routing_provider_unavailable',
          'The routing service is currently unreachable. Please try again later.',
        );
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) {
        if (response.status === 400 && payload?.code === 'NoRoute') {
          throw new AppError(404, 'no_route_found', 'No drivable or walkable route was found between those points.');
        }
        throw new AppError(
          502,
          'routing_provider_unavailable',
          `Routing provider returned an error (${response.status}).`,
        );
      }

      if (!payload || payload.code !== 'Ok' || !Array.isArray(payload.routes) || payload.routes.length === 0) {
        if (payload?.code === 'NoRoute' || payload?.code === 'NoSegment') {
          throw new AppError(404, 'no_route_found', 'No route could be found between the selected origin and destination.');
        }
        throw new AppError(
          502,
          'routing_provider_unavailable',
          'Routing provider returned an unexpected response.',
        );
      }

      const validRoutes = payload.routes
        .filter((r) => r?.geometry?.type === 'LineString' && Array.isArray(r.geometry.coordinates) && r.geometry.coordinates.length >= 2)
        .map((r, idx) => normalizeOsrmRoute(r, idx, modeMeta.osrmProfile));

      if (validRoutes.length === 0) {
        throw new AppError(502, 'routing_provider_unavailable', 'Routing provider returned invalid route geometry.');
      }

      const result = {
        provider: 'osrm',
        routes: validRoutes,
      };
      writeCache(key, result);

      return {
        ...result,
        mode_info: modeMeta,
        cached: false,
      };
    },
  };
}

export const osrmRoutingAdapter = createOsrmRoutingAdapter();

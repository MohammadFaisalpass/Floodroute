import { config } from '../config/env.js';

/**
 * Curated Bangladesh locality & landmark fallback/boost index.
 * Ensures key divisions, districts, and urban neighbourhoods (e.g. Agrabad, GEC Circle,
 * Dhanmondi, Gulshan) resolve reliably even if upstream Nominatim is rate-limited.
 */
export const BANGLADESH_PLACES_INDEX = [
  { name: 'Agrabad, Chattogram', locality: 'Agrabad', district: 'Chattogram', division: 'Chattogram', lat: 22.3237, lng: 91.8091, type: 'neighbourhood' },
  { name: 'GEC Circle, Chattogram', locality: 'GEC Circle', district: 'Chattogram', division: 'Chattogram', lat: 22.3591, lng: 91.8215, type: 'landmark' },
  { name: 'Halishahar, Chattogram', locality: 'Halishahar', district: 'Chattogram', division: 'Chattogram', lat: 22.3367, lng: 91.7749, type: 'neighbourhood' },
  { name: 'Chawkbazar, Chattogram', locality: 'Chawkbazar', district: 'Chattogram', division: 'Chattogram', lat: 22.3583, lng: 91.8383, type: 'neighbourhood' },
  { name: '2 No. Gate, Chattogram', locality: '2 No. Gate', district: 'Chattogram', division: 'Chattogram', lat: 22.3673, lng: 91.823, type: 'landmark' },
  { name: 'Nasirabad, Chattogram', locality: 'Nasirabad', district: 'Chattogram', division: 'Chattogram', lat: 22.3642, lng: 91.8165, type: 'neighbourhood' },
  { name: 'Muradpur, Chattogram', locality: 'Muradpur', district: 'Chattogram', division: 'Chattogram', lat: 22.3688, lng: 91.8367, type: 'neighbourhood' },
  { name: 'Dhanmondi, Dhaka', locality: 'Dhanmondi', district: 'Dhaka', division: 'Dhaka', lat: 23.7461, lng: 90.3742, type: 'neighbourhood' },
  { name: 'Gulshan, Dhaka', locality: 'Gulshan', district: 'Dhaka', division: 'Dhaka', lat: 23.7925, lng: 90.4078, type: 'neighbourhood' },
  { name: 'Banani, Dhaka', locality: 'Banani', district: 'Dhaka', division: 'Dhaka', lat: 23.7937, lng: 90.4066, type: 'neighbourhood' },
  { name: 'Uttara, Dhaka', locality: 'Uttara', district: 'Dhaka', division: 'Dhaka', lat: 23.8759, lng: 90.3795, type: 'neighbourhood' },
  { name: 'Mirpur, Dhaka', locality: 'Mirpur', district: 'Dhaka', division: 'Dhaka', lat: 23.8223, lng: 90.3654, type: 'neighbourhood' },
  { name: 'Motijheel, Dhaka', locality: 'Motijheel', district: 'Dhaka', division: 'Dhaka', lat: 23.733, lng: 90.4172, type: 'neighbourhood' },
  { name: 'Dhaka', locality: 'Dhaka', district: 'Dhaka', division: 'Dhaka', lat: 23.8103, lng: 90.4125, type: 'city' },
  { name: 'Chattogram', locality: 'Chattogram', district: 'Chattogram', division: 'Chattogram', lat: 22.3569, lng: 91.7832, type: 'city' },
  { name: 'Sylhet', locality: 'Sylhet', district: 'Sylhet', division: 'Sylhet', lat: 24.8949, lng: 91.8687, type: 'city' },
  { name: 'Khulna', locality: 'Khulna', district: 'Khulna', division: 'Khulna', lat: 22.8456, lng: 89.5403, type: 'city' },
  { name: 'Rajshahi', locality: 'Rajshahi', district: 'Rajshahi', division: 'Rajshahi', lat: 24.3745, lng: 88.6042, type: 'city' },
  { name: 'Barishal', locality: 'Barishal', district: 'Barishal', division: 'Barishal', lat: 22.701, lng: 90.3535, type: 'city' },
  { name: 'Rangpur', locality: 'Rangpur', district: 'Rangpur', division: 'Rangpur', lat: 25.7439, lng: 89.2752, type: 'city' },
  { name: 'Mymensingh', locality: 'Mymensingh', district: 'Mymensingh', division: 'Mymensingh', lat: 24.7471, lng: 90.4203, type: 'city' },
  { name: "Cox's Bazar", locality: "Cox's Bazar", district: "Cox's Bazar", division: 'Chattogram', lat: 21.4272, lng: 92.0058, type: 'city' },
  { name: 'Cumilla', locality: 'Cumilla', district: 'Cumilla', division: 'Chattogram', lat: 23.4607, lng: 91.1809, type: 'city' },
  { name: 'Gazipur', locality: 'Gazipur', district: 'Gazipur', division: 'Dhaka', lat: 23.9999, lng: 90.4203, type: 'city' },
  { name: 'Narayanganj', locality: 'Narayanganj', district: 'Narayanganj', division: 'Dhaka', lat: 23.6238, lng: 90.5, type: 'city' },
  { name: 'Bogura', locality: 'Bogura', district: 'Bogura', division: 'Rajshahi', lat: 24.8465, lng: 89.3776, type: 'city' },
  { name: 'Jashore', locality: 'Jashore', district: 'Jashore', division: 'Khulna', lat: 23.1664, lng: 89.2081, type: 'city' },
  { name: 'Sunamganj', locality: 'Sunamganj', district: 'Sunamganj', division: 'Sylhet', lat: 25.0658, lng: 91.395, type: 'city' },
];

function matchLocalPlaces(query, limit = 6) {
  const tokens = query
    .toLowerCase()
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return [];

  return BANGLADESH_PLACES_INDEX.filter((place) => {
    const haystack = `${place.name} ${place.locality} ${place.district} ${place.division}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  })
    .slice(0, limit)
    .map((p) => ({
      id: `local-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: p.name,
      locality: p.locality,
      district: p.district,
      lat: p.lat,
      lng: p.lng,
      type: p.type,
      source: 'bangladesh-index',
    }));
}

export function createGeocodeService({
  baseUrl = config.geocode?.baseUrl || 'https://nominatim.openstreetmap.org',
  timeoutMs = config.geocode?.timeoutMs || 5000,
  cacheTtlMs = 15 * 60 * 1000,
  fetchImpl = globalThis.fetch,
  now = () => Date.now(),
} = {}) {
  const searchCache = new Map();
  const reverseCache = new Map();

  function readCache(cache, key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (now() - entry.storedAt > cacheTtlMs) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  function writeCache(cache, key, value) {
    if (cache.size >= 300) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, { storedAt: now(), value });
  }

  return {
    providerName: 'nominatim-bd',

    async search({ q, limit = 6 }) {
      const cleanQ = String(q || '').trim();
      if (cleanQ.length < 2) return { results: [], provider: this.providerName, cached: false };

      const cacheKey = `${cleanQ.toLowerCase()}:${limit}`;
      const cached = readCache(searchCache, cacheKey);
      if (cached) return { ...cached, cached: true };

      const localMatches = matchLocalPlaces(cleanQ, limit);

      let remoteResults = [];
      let providerWarning = null;

      if (typeof fetchImpl === 'function') {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const params = new URLSearchParams({
            format: 'jsonv2',
            addressdetails: '1',
            countrycodes: 'bd',
            limit: String(limit),
            q: cleanQ,
          });
          const res = await fetchImpl(`${baseUrl}/search?${params}`, {
            headers: {
              Accept: 'application/json',
              'Accept-Language': 'en,bn',
              'User-Agent': 'FloodRoute/1.0 (urban-flood-awareness)',
            },
            signal: controller.signal,
          });
          if (res.ok) {
            const rows = await res.json();
            if (Array.isArray(rows)) {
              remoteResults = rows
                .map((row) => ({
                  id: `osm-${row.place_id}`,
                  name: row.display_name?.split(',').slice(0, 3).join(', ') || row.name || cleanQ,
                  locality:
                    row.address?.suburb ||
                    row.address?.neighbourhood ||
                    row.address?.town ||
                    row.address?.city ||
                    row.name ||
                    '',
                  district: row.address?.state_district || row.address?.county || '',
                  lat: Number(row.lat),
                  lng: Number(row.lon),
                  type: row.type || row.category || 'place',
                  source: 'nominatim',
                }))
                .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng));
            }
          } else {
            providerWarning = `Geocoding provider returned HTTP ${res.status}; showing local Bangladesh matches.`;
          }
        } catch {
          providerWarning = 'Geocoding provider unreachable; showing local Bangladesh matches.';
        } finally {
          clearTimeout(timer);
        }
      }

      // Merge local curated matches + remote Nominatim results, deduplicating nearby coordinates
      const merged = [...localMatches];
      for (const r of remoteResults) {
        const dup = merged.some(
          (m) => Math.abs(m.lat - r.lat) < 0.008 && Math.abs(m.lng - r.lng) < 0.008,
        );
        if (!dup && merged.length < limit) merged.push(r);
      }

      const result = {
        results: merged.slice(0, limit),
        provider: this.providerName,
        warning: providerWarning,
        cached: false,
      };
      writeCache(searchCache, cacheKey, result);
      return result;
    },

    async reverse({ lat, lng }) {
      const key = `${Number(lat).toFixed(4)},${Number(lng).toFixed(4)}`;
      const cached = readCache(reverseCache, key);
      if (cached) return { ...cached, cached: true };

      if (typeof fetchImpl !== 'function') {
        return { available: false, lat, lng, place_name: null, source: this.providerName };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const params = new URLSearchParams({
          format: 'jsonv2',
          lat: Number(lat).toFixed(6),
          lon: Number(lng).toFixed(6),
          zoom: '16',
        });
        const res = await fetchImpl(`${baseUrl}/reverse?${params}`, {
          headers: {
            Accept: 'application/json',
            'Accept-Language': 'en,bn',
            'User-Agent': 'FloodRoute/1.0 (urban-flood-awareness)',
          },
          signal: controller.signal,
        });
        if (!res.ok) {
          return { available: false, lat, lng, place_name: null, source: this.providerName };
        }
        const data = await res.json();
        const addr = data?.address ?? {};
        const locality =
          addr.road ||
          addr.neighbourhood ||
          addr.suburb ||
          addr.village ||
          addr.town ||
          addr.city ||
          null;
        const district = addr.state_district || addr.county || addr.state || null;
        const placeName =
          data?.display_name?.split(',').slice(0, 3).join(', ') ||
          [locality, district].filter(Boolean).join(', ') ||
          null;

        const out = {
          available: Boolean(placeName),
          lat: Number(lat),
          lng: Number(lng),
          place_name: placeName,
          locality,
          district,
          source: 'nominatim',
          cached: false,
        };
        writeCache(reverseCache, key, out);
        return out;
      } catch {
        return { available: false, lat, lng, place_name: null, source: this.providerName };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export const geocodeService = createGeocodeService();

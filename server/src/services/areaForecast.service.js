import { isSupabaseConfigured } from '../config/supabase.js';
import { getAnonClient } from '../lib/supabase.js';
import { boundingBox } from '../lib/geo.js';
import { openMeteoWeatherService } from './weather/openMeteo.service.js';
import { openMeteoMarineService } from './weather/marine.service.js';
import { evaluateAreaPrediction, PILOT_AREA_METADATA } from './prediction.service.js';
import { estimateDepartureWindow } from './departureWindow.service.js';

async function defaultLoadAreaReports({ lat, lng, radiusMeters = 3500 }) {
  if (!isSupabaseConfigured()) return [];
  try {
    const box = boundingBox(lat, lng, radiusMeters);
    const { data, error } = await getAnonClient()
      .from('public_reports')
      .select('id, latitude, longitude, depth_category, observed_at, status, expires_at')
      .gte('latitude', box.minLat)
      .lte('latitude', box.maxLat)
      .gte('longitude', box.minLng)
      .lte('longitude', box.maxLng)
      .in('status', ['active', 'approved'])
      .limit(100);

    if (error) return [];
    return data ?? [];
  } catch {
    return [];
  }
}

export function createAreaForecastService({
  weatherService = openMeteoWeatherService,
  marineService = openMeteoMarineService,
  loadAreaReports = defaultLoadAreaReports,
  now = () => new Date(),
} = {}) {
  return {
    async getAreaForecast({ areaKey = 'chattogram', lat, lng }) {
      const preset = PILOT_AREA_METADATA[areaKey] ?? PILOT_AREA_METADATA.chattogram;
      const targetArea =
        Number.isFinite(lat) && Number.isFinite(lng)
          ? { key: areaKey || 'custom', name: preset?.name || 'Selected area', lat, lng, lowLying: Boolean(preset?.lowLying) }
          : preset;

      const [weather, marine, recentReports] = await Promise.all([
        weatherService.getRainfallForecast({ lat: targetArea.lat, lng: targetArea.lng }),
        marineService.getMarineContext({ lat: targetArea.lat, lng: targetArea.lng }),
        loadAreaReports({ lat: targetArea.lat, lng: targetArea.lng }),
      ]);

      const t = now();
      const prediction = evaluateAreaPrediction({
        area: targetArea,
        weather,
        marine,
        recentReports,
        now: t,
      });

      const departureSuggestion = estimateDepartureWindow({
        weather,
        recentReports,
        now: t,
      });

      return {
        area: targetArea,
        weather,
        marine,
        prediction,
        departure_suggestion: departureSuggestion,
        generated_at: t.toISOString(),
      };
    },
  };
}

export const areaForecastService = createAreaForecastService();

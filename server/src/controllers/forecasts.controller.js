import { asyncHandler } from '../utils/asyncHandler.js';
import { PILOT_AREA_METADATA } from '../services/prediction.service.js';

export function createForecastsController(service) {
  return {
    area: asyncHandler(async (req, res) => {
      const areaKey = typeof req.query.area === 'string' ? req.query.area.trim().toLowerCase() : 'chattogram';
      const hasLat = req.query.lat !== undefined;
      const hasLng = req.query.lng !== undefined;

      if (hasLat !== hasLng) {
        return res.status(400).json({
          error: 'validation_error',
          message: 'Both lat and lng must be provided together.',
        });
      }

      let lat;
      let lng;
      if (hasLat && hasLng) {
        lat = Number(req.query.lat);
        lng = Number(req.query.lng);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
          return res.status(400).json({
            error: 'validation_error',
            message: 'lat must be -90..90 and lng must be -180..180.',
          });
        }
      } else if (!(areaKey in PILOT_AREA_METADATA)) {
        return res.status(400).json({
          error: 'validation_error',
          message: `Unknown pilot area "${areaKey}".`,
        });
      }

      const result = await service.getAreaForecast({ areaKey, lat, lng });
      return res.json(result);
    }),
  };
}

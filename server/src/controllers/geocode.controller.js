import { asyncHandler } from '../utils/asyncHandler.js';

export function createGeocodeController(service) {
  return {
    search: asyncHandler(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2 || q.length > 120) {
        return res.status(400).json({
          error: 'validation_error',
          message: 'Query parameter q must be between 2 and 120 characters.',
        });
      }
      const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 6));
      const result = await service.search({ q, limit });
      return res.json(result);
    }),

    reverse: asyncHandler(async (req, res) => {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        return res.status(400).json({
          error: 'validation_error',
          message: 'Valid lat (-90..90) and lng (-180..180) are required.',
        });
      }
      const result = await service.reverse({ lat, lng });
      return res.json(result);
    }),
  };
}

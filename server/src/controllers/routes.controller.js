import { asyncHandler } from '../utils/asyncHandler.js';
import { validateRouteAlternativesQuery } from '../validators/routes.validator.js';

export function createRoutesController(service) {
  return {
    alternatives: asyncHandler(async (req, res) => {
      const { error, value } = validateRouteAlternativesQuery(req.query);
      if (error) {
        return res.status(400).json(error);
      }

      const result = await service.getAlternatives(value);
      return res.json(result);
    }),
  };
}

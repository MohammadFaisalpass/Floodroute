import { asyncHandler } from '../utils/asyncHandler.js';
import {
  validateCreateVerification,
  validateReportIdParam,
} from '../validators/verification.validator.js';

export function createVerificationsController(service) {
  return {
    create: asyncHandler(async (req, res) => {
      const { error, value } = validateCreateVerification(req.body);
      if (error) return res.status(400).json(error);

      const result = await service.submitVote({
        reportId: value.report_id,
        userId: req.auth.user.id,
        vote: value.vote,
        accessToken: req.auth.accessToken,
      });

      return res.status(201).json(result);
    }),

    summary: asyncHandler(async (req, res) => {
      const { error, value } = validateReportIdParam(req.params.reportId);
      if (error) return res.status(400).json(error);

      const result = await service.getSummary({
        reportId: value,
        userId: req.auth?.user?.id ?? null,
      });

      return res.json(result);
    }),
  };
}

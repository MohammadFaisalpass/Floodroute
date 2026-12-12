import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/** 404 for any route that did not match. */
export function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found.`));
}

/**
 * Centralised error handler. Every error leaves the API in the same shape:
 *   { "status": "error", "error": { "code": "...", "message": "..." } }
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong on our side. Please try again.';
  let details;

  if (err instanceof AppError) {
    ({ statusCode, code, message, details } = err);
  } else if (Number.isInteger(err?.status) && err.status >= 400 && err.status <= 599) {
    statusCode = err.status;
    code = typeof err.code === 'string' && /^[A-Z0-9_]+$/.test(err.code) ? err.code : 'REQUEST_FAILED';
    message = err.message || 'The request could not be completed.';
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'The request body is not valid JSON.';
  } else if (err?.type === 'entity.too.large') {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = `The request body is larger than the ${config.jsonBodyLimit} limit.`;
  }

  if (statusCode >= 500 && !config.isTest) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  }

  const body = { status: 'error', error: { code, message } };
  if (details !== undefined) body.error.details = details;

  res.status(statusCode).json(body);
}

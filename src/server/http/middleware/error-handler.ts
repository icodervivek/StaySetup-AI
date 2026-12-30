import type { ErrorRequestHandler } from 'express';
import { ServiceError } from '../../application/project-service';
import { logger } from '../../infrastructure/logging/logger';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ServiceError) return res.status(error.statusCode).json({ error: error.message, ...(error.details ? { details: error.details } : {}) });
  logger.error('unhandled_request_error', { message: error instanceof Error ? error.message : 'unknown' });
  return res.status(500).json({ error: 'Unexpected server error' });
};

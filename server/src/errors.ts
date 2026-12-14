import { ErrorRequestHandler, RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

export const requestId: RequestHandler = (_req, res, next) => {
  res.locals.requestId = randomUUID();
  res.setHeader('X-Request-ID', res.locals.requestId);
  next();
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected server error occurred.';
  let details: unknown;
  if (error instanceof ApiError) {
    ({ status, code, message, details } = error);
  } else if (error instanceof ZodError) {
    status = 400; code = 'VALIDATION_ERROR'; message = 'Please correct the supplied fields.';
    details = error.issues.map(i => ({ field: i.path.join('.'), message: i.message }));
  } else {
    const number = error.number ?? error.originalError?.info?.number;
    if ([2601, 2627].includes(number)) {
      status = 409; code = 'DUPLICATE_RECORD'; message = 'A record with this key, team name, or email already exists.';
    } else if (number === 547) {
      status = 409; code = 'RELATIONSHIP_CONFLICT'; message = 'This operation conflicts with a related record or database constraint. Remove dependent records first.';
    } else if (number === 1205) {
      status = 409; code = 'TRANSACTION_CONFLICT'; message = 'Another transaction changed related data. Please retry.';
    } else if (number === 2628 || number === 8152) {
      status = 400; code = 'VALUE_TOO_LONG'; message = 'A field exceeds its database length.';
    } else if (['ESOCKET', 'ELOGIN', 'ETIMEOUT', 'ECONNCLOSED', 'ENOTOPEN', 'EINSTLOOKUP', 'ECONNRESET'].includes(error.code) || number === 4060 || error.code === 'MODULE_NOT_FOUND') {
      status = 503; code = 'DATABASE_UNAVAILABLE'; message = 'SQL Server is unavailable. Check the server environment and SQL Server service.';
    } else if (error.type === 'entity.parse.failed') {
      status = 400; code = 'INVALID_JSON'; message = 'The request body must contain valid JSON.';
    } else if (error.type === 'entity.too.large') {
      status = 413; code = 'BODY_TOO_LARGE'; message = 'The request body exceeds 256 KB.';
    }
  }
  if (status >= 500) console.error(JSON.stringify({ requestId: res.locals.requestId, code, error: String(error.message).replace(/password\s*[=:]\s*[^;\s]+/gi, 'password=[redacted]') }));
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}), requestId: res.locals.requestId } });
  if (res.destroyed) res.locals.releaseDatabaseGate?.();
};

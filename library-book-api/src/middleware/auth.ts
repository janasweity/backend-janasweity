import type { RequestHandler } from 'express';
import { HttpError } from '../errors/http-error.js';
import type { Role } from '../models/user.js';
import { TokenExpiredError, verifyAccessToken } from '../services/token.service.js';

/**
 * Reads `Authorization: Bearer <token>`, verifies the access token and sets req.user.
 * Missing, malformed, invalid or expired token → 401.
 */
export const authenticate: RequestHandler = (req, res, next) => {
  res.setHeader('WWW-Authenticate', 'Bearer');

  const header = req.headers.authorization;
  if (!header) throw new HttpError(401, 'Authentication required');

  const [scheme, token, ...rest] = header.trim().split(/\s+/);
  if (scheme?.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
    throw new HttpError(401, 'Authorization header must be: Bearer <token>');
  }

  try {
    req.user = verifyAccessToken(token);
  } catch (error) {
    if (error instanceof TokenExpiredError) throw new HttpError(401, 'Access token expired');
    throw new HttpError(401, 'Invalid access token');
  }

  res.removeHeader('WWW-Authenticate');
  next();
};

/** Must run after authenticate. Role not in the list → 403. */
export function authorize(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) throw new HttpError(401, 'Authentication required');
    if (!roles.includes(req.user.role)) {
      throw new HttpError(403, 'You do not have permission to perform this action');
    }
    next();
  };
}

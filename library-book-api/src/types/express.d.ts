import type { AuthUser } from '../models/user.js';

// Adds req.user, set by the authenticate middleware.
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};

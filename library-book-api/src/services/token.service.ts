import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import type { AuthUser } from '../models/user.js';

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_TTL = '7d';
const ALGORITHM = 'HS256';

const accessPayloadSchema = z.object({
  userId: z.number().int().positive(),
  role: z.enum(['USER', 'ADMIN']),
});

const refreshPayloadSchema = z.object({
  userId: z.number().int().positive(),
  exp: z.number(),
});

export class TokenExpiredError extends Error {}
export class InvalidTokenError extends Error {}

function verify(token: string, secret: string, options: jwt.VerifyOptions = {}): unknown {
  try {
    return jwt.verify(token, secret, { ...options, algorithms: [ALGORITHM] });
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) throw new TokenExpiredError();
    throw new InvalidTokenError();
  }
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign({ userId: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

/** Throws TokenExpiredError or InvalidTokenError. */
export function verifyAccessToken(token: string): AuthUser {
  const parsed = accessPayloadSchema.safeParse(verify(token, env.JWT_ACCESS_SECRET));
  if (!parsed.success) throw new InvalidTokenError();
  return { id: parsed.data.userId, role: parsed.data.role };
}

export function signRefreshToken(userId: number): { token: string; expiresAt: Date } {
  // jwtid makes every refresh token unique, even two issued in the same second.
  const token = jwt.sign({ userId }, env.JWT_REFRESH_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: REFRESH_TOKEN_TTL,
    jwtid: randomUUID(),
  });
  const { exp } = refreshPayloadSchema.parse(jwt.decode(token));
  return { token, expiresAt: new Date(exp * 1000) };
}

/** Throws TokenExpiredError or InvalidTokenError. */
export function verifyRefreshToken(
  token: string,
  options: { ignoreExpiration?: boolean } = {},
): { userId: number } {
  const parsed = refreshPayloadSchema.safeParse(verify(token, env.JWT_REFRESH_SECRET, options));
  if (!parsed.success) throw new InvalidTokenError();
  return { userId: parsed.data.userId };
}

// Refresh tokens are stored as SHA-256 hashes, so a leaked database cannot be replayed.
// (A fast hash is fine here: the token is already a long random value, unlike a password.)
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

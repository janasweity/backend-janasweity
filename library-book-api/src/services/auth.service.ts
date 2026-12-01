import { prisma } from '../db/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { HttpError } from '../errors/http-error.js';
import { publicUserSelect, type PublicUser } from '../models/user.js';
import type { CredentialsInput } from '../schemas/auth.schema.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password.service.js';
import {
  hashToken,
  InvalidTokenError,
  signAccessToken,
  signRefreshToken,
  TokenExpiredError,
  verifyRefreshToken,
} from './token.service.js';

export type TokenPair = { accessToken: string; refreshToken: string };

const invalidCredentials = () => new HttpError(401, 'Invalid email or password');
const invalidRefreshToken = () => new HttpError(401, 'Invalid or expired refresh token');

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

// Creates a refresh token row (stored hashed) and returns the token pair.
// `db` is either prisma or a transaction client, so rotation can run atomically.
async function issueTokens(
  db: Prisma.TransactionClient,
  user: { id: number; role: PublicUser['role'] },
): Promise<TokenPair> {
  const { token, expiresAt } = signRefreshToken(user.id);
  await db.refreshToken.create({
    data: { tokenHash: hashToken(token), userId: user.id, expiresAt },
  });
  return { accessToken: signAccessToken(user), refreshToken: token };
}

export async function register(input: CredentialsInput): Promise<PublicUser> {
  try {
    // role is not set here, so the database default (USER) is always used.
    return await prisma.user.create({
      data: { email: input.email, passwordHash: await hashPassword(input.password) },
      select: publicUserSelect,
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, 'Email is already registered');
    throw error;
  }
}

export async function login(input: CredentialsInput): Promise<TokenPair & { user: PublicUser }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !passwordOk) throw invalidCredentials();

  const tokens = await issueTokens(prisma, user);
  const { passwordHash: _omit, ...publicUser } = user;
  return { ...tokens, user: publicUser };
}

export async function refresh(refreshToken: string): Promise<TokenPair> {
  try {
    verifyRefreshToken(refreshToken);
  } catch (error) {
    if (error instanceof TokenExpiredError || error instanceof InvalidTokenError) {
      throw invalidRefreshToken();
    }
    throw error;
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: { select: { id: true, role: true } } },
  });
  if (!stored) throw invalidRefreshToken();

  // Reuse of an already-rotated token means it may have been stolen:
  // revoke every active token of that user so they must log in again.
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw invalidRefreshToken();
  }
  if (stored.expiresAt <= new Date()) throw invalidRefreshToken();

  // Rotation: revoke the old token and issue a new pair in one transaction.
  // The `revokedAt: null` condition makes two parallel refreshes with the same token
  // impossible — only one of them can revoke it.
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count !== 1) throw invalidRefreshToken();
    return issueTokens(tx, stored.user);
  });
}

export async function logout(refreshToken: string): Promise<void> {
  try {
    // An expired token can still be logged out; only forged/garbage tokens are rejected.
    verifyRefreshToken(refreshToken, { ignoreExpiration: true });
  } catch (error) {
    if (error instanceof InvalidTokenError) throw invalidRefreshToken();
    throw error;
  }
  // Idempotent: logging out twice with the same token still returns 204.
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: number): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  // Token is valid but the account was deleted.
  if (!user) throw new HttpError(401, 'User no longer exists');
  return user;
}

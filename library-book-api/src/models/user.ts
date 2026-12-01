import type { Prisma, Role, User } from '../generated/prisma/client.js';

export type { Role };

// Every query that returns a user to the client uses this select,
// so passwordHash is never read into a response object.
export const publicUserSelect = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Omit<User, 'passwordHash'>;

// What the authenticate middleware attaches to req.user (taken from the access token).
export type AuthUser = { id: number; role: Role };

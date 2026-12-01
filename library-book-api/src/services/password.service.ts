import bcrypt from 'bcryptjs';

// Kept separate from auth.service.ts so the seed script can hash the admin password
// without needing the JWT secrets.
const SALT_ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

// Compared against when the email does not exist, so a wrong email takes as long as a
// wrong password and response times do not reveal which emails are registered.
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

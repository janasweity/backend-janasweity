import { z } from 'zod';

// Trim + lowercase first so "Jana@Mail.com " and "jana@mail.com" are the same account.
export const emailSchema = z
  .string({
    error: (issue) => (issue.input === undefined ? 'email is required' : 'email must be a string'),
  })
  .trim()
  .toLowerCase()
  .pipe(z.email('email must be a valid email address'));

// bcrypt only uses the first 72 bytes of a password, so longer ones are rejected.
export const passwordSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined ? 'password is required' : 'password must be a string',
  })
  .min(8, 'password must be at least 8 characters')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'password must be at most 72 bytes');

// strictObject rejects unknown fields, so a client cannot send "role": "ADMIN".
export const credentialsSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
});

export const refreshTokenBodySchema = z.strictObject({
  refreshToken: z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'refreshToken is required' : 'refreshToken must be a string',
    })
    .min(1, 'refreshToken cannot be empty'),
});

export type CredentialsInput = z.infer<typeof credentialsSchema>;

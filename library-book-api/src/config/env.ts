import { z } from 'zod';

// Validated once at startup (server.ts imports this before the app), so a missing or
// weak secret stops the server immediately instead of failing on the first request.
const secret = (name: string) =>
  z
    .string({ error: `${name} is required` })
    .min(32, `${name} must be at least 32 characters (generate a long random string)`);

const envSchema = z
  .object({
    DATABASE_URL: z.string({ error: 'DATABASE_URL is required' }).min(1, 'DATABASE_URL is required'),
    PORT: z.coerce.number().int().positive().default(3000),
    JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
    JWT_REFRESH_SECRET: secret('JWT_REFRESH_SECRET'),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different',
    path: ['JWT_REFRESH_SECRET'],
  });

const result = envSchema.safeParse(process.env);
if (!result.success) {
  const problems = result.error.issues.map((issue) => `  - ${issue.message}`).join('\n');
  throw new Error(`Invalid environment variables (check your .env):\n${problems}`);
}

export const env = result.data;

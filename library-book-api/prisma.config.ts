import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Read loosely so `prisma generate` (run by install/build) works without a .env.
    // Commands that talk to the database will still fail clearly if it is missing.
    url: process.env.DATABASE_URL ?? '',
  },
});

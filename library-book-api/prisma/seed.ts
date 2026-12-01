import 'dotenv/config';
import { z } from 'zod';
import { prisma } from '../src/db/prisma.js';
import { emailSchema, passwordSchema } from '../src/schemas/auth.schema.js';
import { hashPassword } from '../src/services/password.service.js';

// ---- Admin user (from ADMIN_EMAIL / ADMIN_PASSWORD in .env) ----
const adminEnv = z
  .object({
    ADMIN_EMAIL: emailSchema,
    ADMIN_PASSWORD: passwordSchema.refine(
      (value) => !value.startsWith('CHANGE_ME'),
      'replace the CHANGE_ME placeholder with a real password',
    ),
  })
  .safeParse(process.env);

if (!adminEnv.success) {
  const problems = adminEnv.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  console.error(`Cannot seed admin user. Fix these values in .env:\n${problems}`);
  await prisma.$disconnect();
  process.exit(1);
}

const { ADMIN_EMAIL, ADMIN_PASSWORD } = adminEnv.data;
const existingAdmin = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });

if (!existingAdmin) {
  await prisma.user.create({
    data: { email: ADMIN_EMAIL, passwordHash: await hashPassword(ADMIN_PASSWORD), role: 'ADMIN' },
  });
  console.log(`Created admin user ${ADMIN_EMAIL}.`);
} else if (existingAdmin.role !== 'ADMIN') {
  // Promote, but never overwrite the password of an existing account.
  await prisma.user.update({ where: { id: existingAdmin.id }, data: { role: 'ADMIN' } });
  console.log(`Promoted existing user ${ADMIN_EMAIL} to ADMIN.`);
} else {
  console.log(`Skipped admin: ${ADMIN_EMAIL} already exists.`);
}

// ---- Books: same two starter books the in-memory version had ----
const books = [
  { title: 'Clean Code', author: 'Robert C. Martin', genre: 'Programming', available: true },
  { title: 'Dune', author: 'Frank Herbert', genre: 'Sci-Fi', available: false },
];

const count = await prisma.book.count();
if (count === 0) {
  await prisma.book.createMany({ data: books });
  console.log(`Seeded ${books.length} books.`);
} else {
  console.log(`Skipped seeding: table already has ${count} books.`);
}
await prisma.$disconnect();

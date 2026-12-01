import 'dotenv/config';
import { prisma } from '../src/db/prisma.js';

// Same two starter books the in-memory version had.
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

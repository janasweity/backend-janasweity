import { prisma } from '../db/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import type { Book } from '../models/book.js';
import type { CreateBookInput, UpdateBookInput } from '../schemas/book.schema.js';
import { HttpError } from '../errors/http-error.js';

const notFound = (id: number) => new HttpError(404, `Book with id ${id} not found`);

// Prisma throws P2025 when update/delete targets a row that does not exist.
function isRecordNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

export function getAllBooks(): Promise<Book[]> {
  return prisma.book.findMany({ orderBy: { id: 'asc' } });
}

export async function getBookById(id: number): Promise<Book> {
  const book = await prisma.book.findUnique({ where: { id } });
  if (!book) throw notFound(id);
  return book;
}

export function createBook(input: CreateBookInput): Promise<Book> {
  return prisma.book.create({ data: input });
}

export async function updateBook(id: number, changes: UpdateBookInput): Promise<Book> {
  try {
    return await prisma.book.update({ where: { id }, data: changes });
  } catch (error) {
    if (isRecordNotFound(error)) throw notFound(id);
    throw error;
  }
}

export async function deleteBook(id: number): Promise<void> {
  try {
    await prisma.book.delete({ where: { id } });
  } catch (error) {
    if (isRecordNotFound(error)) throw notFound(id);
    throw error;
  }
}

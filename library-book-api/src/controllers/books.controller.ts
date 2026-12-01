import type { Request, Response } from 'express';
import * as booksService from '../services/books.service.js';
import { createBookSchema, updateBookSchema } from '../schemas/book.schema.js';
import { HttpError } from '../errors/http-error.js';

type IdParams = { id: string };

// Largest value a PostgreSQL INTEGER column (Prisma Int) can hold.
const MAX_DB_INT = 2_147_483_647;

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'id must be a positive integer');
  }
  // Larger ids can never exist; answer 404 instead of letting Postgres overflow into a 500.
  if (id > MAX_DB_INT) {
    throw new HttpError(404, `Book with id ${id} not found`);
  }
  return id;
}

// Express 5 forwards rejected promises to the central error handler automatically.

export async function listBooks(_req: Request, res: Response): Promise<void> {
  res.json(await booksService.getAllBooks());
}

export async function getBook(req: Request<IdParams>, res: Response): Promise<void> {
  res.json(await booksService.getBookById(parseId(req.params.id)));
}

export async function createBook(req: Request, res: Response): Promise<void> {
  const input = createBookSchema.parse(req.body);
  res.status(201).json(await booksService.createBook(input));
}

export async function updateBook(req: Request<IdParams>, res: Response): Promise<void> {
  const id = parseId(req.params.id);
  const changes = updateBookSchema.parse(req.body);
  res.json(await booksService.updateBook(id, changes));
}

export async function deleteBook(req: Request<IdParams>, res: Response): Promise<void> {
  await booksService.deleteBook(parseId(req.params.id));
  res.status(204).send();
}

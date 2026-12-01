import { Router } from 'express';
import * as booksController from '../controllers/books.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const booksRouter = Router();

// Applied per route (not router.use) so unknown routes like POST /api/books/1 still return 404.
const anyUser = [authenticate, authorize('USER', 'ADMIN')];
const adminOnly = [authenticate, authorize('ADMIN')];

booksRouter.get('/', anyUser, booksController.listBooks);
booksRouter.get('/:id', anyUser, booksController.getBook);
booksRouter.post('/', adminOnly, booksController.createBook);
booksRouter.patch('/:id', adminOnly, booksController.updateBook);
booksRouter.delete('/:id', adminOnly, booksController.deleteBook);

import { Router } from 'express';
import {
  archiveBookController,
  createBookController,
  deleteBookController,
  getBookController,
  listBooksController,
  updateBookController,
} from '../controllers/books.controller';
import {
  createCopyController,
  listBookCopiesController,
} from '../controllers/copies.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  archiveBookSchema,
  createBookSchema,
  createCopySchema,
  listBooksQuerySchema,
  updateBookSchema,
} from '../schemas/book.schema';
import { idParamSchema } from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listBooksQuerySchema }), listBooksController);
router.get('/:id', validate({ params: idParamSchema }), getBookController);
router.post(
  '/',
  requireRole('admin', 'librarian'),
  validate({ body: createBookSchema }),
  createBookController
);
router.patch(
  '/:id',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema, body: updateBookSchema }),
  updateBookController
);
router.patch(
  '/:id/archive',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema, body: archiveBookSchema }),
  archiveBookController
);
router.delete(
  '/:id',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema }),
  deleteBookController
);

router.get(
  '/:id/copies',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema }),
  listBookCopiesController
);
router.post(
  '/:id/copies',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema, body: createCopySchema }),
  createCopyController
);

export default router;

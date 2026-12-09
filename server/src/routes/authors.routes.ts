import { Router } from 'express';
import {
  createAuthorController,
  listAuthorsController,
  updateAuthorController,
} from '../controllers/authors.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  createAuthorSchema,
  idParamSchema,
  listAuthorsQuerySchema,
  updateAuthorSchema,
} from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listAuthorsQuerySchema }), listAuthorsController);
router.post(
  '/',
  requireRole('admin', 'librarian'),
  validate({ body: createAuthorSchema }),
  createAuthorController
);
router.patch(
  '/:id',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema, body: updateAuthorSchema }),
  updateAuthorController
);

export default router;

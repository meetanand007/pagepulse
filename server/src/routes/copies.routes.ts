import { Router } from 'express';
import {
  listAllCopiesController,
  updateCopyStatusController,
} from '../controllers/copies.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { listCopiesQuerySchema, updateCopyStatusSchema } from '../schemas/book.schema';
import { idParamSchema } from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate, requireRole('admin', 'librarian'));

router.get('/', validate({ query: listCopiesQuerySchema }), listAllCopiesController);
router.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: updateCopyStatusSchema }),
  updateCopyStatusController
);

export default router;

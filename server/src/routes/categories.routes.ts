import { Router } from 'express';
import {
  createCategoryController,
  deleteCategoryController,
  listCategoriesController,
  updateCategoryController,
} from '../controllers/categories.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  createCategorySchema,
  idParamSchema,
  updateCategorySchema,
} from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate);

router.get('/', listCategoriesController);
router.post(
  '/',
  requireRole('admin', 'librarian'),
  validate({ body: createCategorySchema }),
  createCategoryController
);
router.patch(
  '/:id',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  updateCategoryController
);
router.delete(
  '/:id',
  requireRole('admin'),
  validate({ params: idParamSchema }),
  deleteCategoryController
);

export default router;

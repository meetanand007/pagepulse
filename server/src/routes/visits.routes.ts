import { Router } from 'express';
import {
  checkInVisitController,
  checkOutVisitController,
  listMyVisitsController,
  listVisitsController,
} from '../controllers/visits.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  checkInVisitSchema,
  listMyVisitsQuerySchema,
  listVisitsQuerySchema,
} from '../schemas/circulation.schema';
import { idParamSchema } from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate);

router.get('/me', validate({ query: listMyVisitsQuerySchema }), listMyVisitsController);
router.get(
  '/',
  requireRole('admin', 'librarian'),
  validate({ query: listVisitsQuerySchema }),
  listVisitsController
);
router.post('/check-in', validate({ body: checkInVisitSchema }), checkInVisitController);
router.post('/:id/check-out', validate({ params: idParamSchema }), checkOutVisitController);

export default router;

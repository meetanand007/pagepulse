import { Router } from 'express';
import { listMemberLoansController } from '../controllers/loans.controller';
import {
  getMemberController,
  listMembersController,
  updateMemberStatusController,
} from '../controllers/members.controller';
import { listMemberVisitsController } from '../controllers/visits.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  listMembersQuerySchema,
  listMyLoansQuerySchema,
  listMyVisitsQuerySchema,
  updateMemberStatusSchema,
} from '../schemas/circulation.schema';
import { idParamSchema } from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate, requireRole('admin', 'librarian'));

router.get('/', validate({ query: listMembersQuerySchema }), listMembersController);
router.get('/:id', validate({ params: idParamSchema }), getMemberController);
router.patch(
  '/:id/status',
  validate({ params: idParamSchema, body: updateMemberStatusSchema }),
  updateMemberStatusController
);
router.get(
  '/:id/loans',
  validate({ params: idParamSchema, query: listMyLoansQuerySchema }),
  listMemberLoansController
);
router.get(
  '/:id/visits',
  validate({ params: idParamSchema, query: listMyVisitsQuerySchema }),
  listMemberVisitsController
);

export default router;

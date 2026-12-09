import { Router } from 'express';
import {
  issueLoanController,
  listLoansController,
  listMyLoansController,
  renewLoanController,
  returnLoanController,
} from '../controllers/loans.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  issueLoanSchema,
  listLoansQuerySchema,
  listMyLoansQuerySchema,
  returnLoanSchema,
} from '../schemas/circulation.schema';
import { idParamSchema } from '../schemas/taxonomy.schema';

const router = Router();

router.use(authenticate);

router.get('/me', validate({ query: listMyLoansQuerySchema }), listMyLoansController);
router.get(
  '/',
  requireRole('admin', 'librarian'),
  validate({ query: listLoansQuerySchema }),
  listLoansController
);
router.post(
  '/',
  requireRole('admin', 'librarian'),
  validate({ body: issueLoanSchema }),
  issueLoanController
);
router.post(
  '/:id/return',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema, body: returnLoanSchema }),
  returnLoanController
);
router.post(
  '/:id/renew',
  requireRole('admin', 'librarian'),
  validate({ params: idParamSchema }),
  renewLoanController
);

export default router;

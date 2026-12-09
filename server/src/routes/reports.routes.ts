import { Router } from 'express';
import {
  exportLoansCsvController,
  getCategoriesReportController,
  getLoansReportController,
  getMonthlyReportController,
  getOverdueReportController,
  getVisitsReportController,
} from '../controllers/reports.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import {
  dateRangeQuerySchema,
  loanCsvQuerySchema,
  loanReportQuerySchema,
  paginationOnlyQuerySchema,
  visitReportQuerySchema,
} from '../schemas/analytics.schema';

const router = Router();

router.use(authenticate, requireRole('admin', 'librarian'));

router.get('/loans', validate({ query: loanReportQuerySchema }), getLoansReportController);
router.get('/loans.csv', validate({ query: loanCsvQuerySchema }), exportLoansCsvController);
router.get('/overdue', validate({ query: paginationOnlyQuerySchema }), getOverdueReportController);
router.get('/monthly', validate({ query: dateRangeQuerySchema }), getMonthlyReportController);
router.get('/categories', validate({ query: dateRangeQuerySchema }), getCategoriesReportController);
router.get('/visits', validate({ query: visitReportQuerySchema }), getVisitsReportController);

export default router;

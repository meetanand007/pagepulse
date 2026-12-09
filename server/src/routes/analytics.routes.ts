import { Router } from 'express';
import { getDashboardAnalyticsController } from '../controllers/analytics.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/authorize';
import { validate } from '../middleware/validate';
import { dateRangeQuerySchema } from '../schemas/analytics.schema';

const router = Router();

router.use(authenticate, requireRole('admin', 'librarian'));

router.get('/dashboard', validate({ query: dateRangeQuerySchema }), getDashboardAnalyticsController);

export default router;

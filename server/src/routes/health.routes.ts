import { Router } from 'express';
import { verifySessionTimezone } from '../db/pool';
import { sendSuccess } from '../utils/response';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const dbCheck = await verifySessionTimezone();
    sendSuccess(res, {
      status: 'ok',
      database: dbCheck.ok ? 'connected' : 'degraded',
      timezone: dbCheck.sessionTimeZone,
      libraryDate: dbCheck.libraryDate,
    });
  } catch {
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database health check failed',
      },
    });
  }
});

export default router;

import type { NextFunction, Request, Response } from 'express';
import type { DateRangeQuery } from '../schemas/analytics.schema';
import { getDashboardAnalytics } from '../services/analytics.service';
import { sendSuccess } from '../utils/response';

export async function getDashboardAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as DateRangeQuery;
    const data = await getDashboardAnalytics(query.from, query.to);
    sendSuccess(res, data, 200);
  } catch (error) {
    next(error);
  }
}

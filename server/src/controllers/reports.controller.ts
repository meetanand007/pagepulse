import type { NextFunction, Request, Response } from 'express';
import type {
  DateRangeQuery,
  LoanCsvQuery,
  LoanReportQuery,
  PaginationOnlyQuery,
  VisitReportQuery,
} from '../schemas/analytics.schema';
import {
  exportLoansCsv,
  getCategoriesReport,
  getLoansReport,
  getMonthlyReport,
  getOverdueReport,
  getVisitsReport,
} from '../services/reports.service';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function getLoansReportController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as LoanReportQuery;
    const { items, meta } = await getLoansReport(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function getOverdueReportController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as PaginationOnlyQuery;
    const { items, meta } = await getOverdueReport(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function getMonthlyReportController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as DateRangeQuery;
    const rows = await getMonthlyReport(query.from, query.to);
    sendSuccess(res, rows, 200);
  } catch (error) {
    next(error);
  }
}

export async function getCategoriesReportController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as DateRangeQuery;
    const rows = await getCategoriesReport(query.from, query.to);
    sendSuccess(res, rows, 200);
  } catch (error) {
    next(error);
  }
}

export async function getVisitsReportController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as VisitReportQuery;
    const { items, meta } = await getVisitsReport(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function exportLoansCsvController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as LoanCsvQuery;
    const csv = await exportLoansCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="loans-report.csv"');
    res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}

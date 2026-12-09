import type { NextFunction, Request, Response } from 'express';
import type {
  CheckInVisitInput,
  ListMyVisitsQuery,
  ListVisitsQuery,
} from '../schemas/circulation.schema';
import { checkInVisit, checkOutVisit, listVisits } from '../services/visits.service';
import { unauthorized } from '../utils/errors';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function checkInVisitController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const body = req.body as CheckInVisitInput;
    const visit = await checkInVisit(req.user, body.memberId);
    sendSuccess(res, { visit }, 201);
  } catch (error) {
    next(error);
  }
}

export async function checkOutVisitController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const visit = await checkOutVisit(Number(req.params.id), req.user);
    sendSuccess(res, { visit }, 200);
  } catch (error) {
    next(error);
  }
}

export async function listVisitsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListVisitsQuery;
    const { items, meta } = await listVisits(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function listMyVisitsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const query = req.query as unknown as ListMyVisitsQuery;
    const { items, meta } = await listVisits({
      ...query,
      memberId: req.user.userId,
    });
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function listMemberVisitsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListMyVisitsQuery;
    const { items, meta } = await listVisits({
      ...query,
      memberId: Number(req.params.id),
    });
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

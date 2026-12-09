import type { NextFunction, Request, Response } from 'express';
import type {
  IssueLoanInput,
  ListLoansQuery,
  ListMyLoansQuery,
  ReturnLoanInput,
} from '../schemas/circulation.schema';
import { issueLoan, listLoans, renewLoan, returnLoan } from '../services/loans.service';
import { unauthorized } from '../utils/errors';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function listLoansController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListLoansQuery;
    const { items, meta } = await listLoans(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function listMyLoansController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const query = req.query as unknown as ListMyLoansQuery;
    const { items, meta } = await listLoans({
      ...query,
      memberId: req.user.userId,
    });
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function listMemberLoansController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListMyLoansQuery;
    const { items, meta } = await listLoans({
      ...query,
      memberId: Number(req.params.id),
    });
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function issueLoanController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const body = req.body as IssueLoanInput;
    const loan = await issueLoan(body.copyId, body.memberId, req.user.userId);
    sendSuccess(res, { loan }, 201);
  } catch (error) {
    next(error);
  }
}

export async function returnLoanController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as ReturnLoanInput;
    const loan = await returnLoan(Number(req.params.id), body.condition);
    sendSuccess(res, { loan }, 200);
  } catch (error) {
    next(error);
  }
}

export async function renewLoanController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const loan = await renewLoan(Number(req.params.id));
    sendSuccess(res, { loan }, 200);
  } catch (error) {
    next(error);
  }
}

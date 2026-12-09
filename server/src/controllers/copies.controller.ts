import type { NextFunction, Request, Response } from 'express';
import type {
  CreateCopyInput,
  ListCopiesQuery,
  UpdateCopyStatusInput,
} from '../schemas/book.schema';
import {
  createCopy,
  listAllCopies,
  listCopiesByBook,
  updateCopyStatus,
} from '../services/copies.service';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function listBookCopiesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const copies = await listCopiesByBook(Number(req.params.id));
    sendSuccess(res, copies, 200);
  } catch (error) {
    next(error);
  }
}

export async function listAllCopiesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListCopiesQuery;
    const { items, meta } = await listAllCopies(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function createCopyController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const copy = await createCopy(Number(req.params.id), req.body as CreateCopyInput);
    sendSuccess(res, { copy }, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateCopyStatusController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as UpdateCopyStatusInput;
    const copy = await updateCopyStatus(Number(req.params.id), body);
    sendSuccess(res, { copy }, 200);
  } catch (error) {
    next(error);
  }
}

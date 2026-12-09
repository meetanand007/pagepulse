import type { NextFunction, Request, Response } from 'express';
import type {
  ArchiveBookInput,
  CreateBookInput,
  ListBooksQuery,
  UpdateBookInput,
} from '../schemas/book.schema';
import {
  createBook,
  deleteBook,
  getBookById,
  listBooks,
  setBookArchived,
  updateBook,
} from '../services/books.service';
import { unauthorized } from '../utils/errors';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function listBooksController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const query = req.query as unknown as ListBooksQuery;
    const { items, meta } = await listBooks(query, req.user.role);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function getBookController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const book = await getBookById(Number(req.params.id), req.user.role);
    sendSuccess(res, { book }, 200);
  } catch (error) {
    next(error);
  }
}

export async function createBookController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const book = await createBook(req.body as CreateBookInput);
    sendSuccess(res, { book }, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateBookController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const book = await updateBook(Number(req.params.id), req.body as UpdateBookInput);
    sendSuccess(res, { book }, 200);
  } catch (error) {
    next(error);
  }
}

export async function archiveBookController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as ArchiveBookInput;
    const book = await setBookArchived(Number(req.params.id), body.isArchived);
    sendSuccess(res, { book }, 200);
  } catch (error) {
    next(error);
  }
}

export async function deleteBookController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteBook(Number(req.params.id));
    sendSuccess(res, { message: 'Book deleted' }, 200);
  } catch (error) {
    next(error);
  }
}

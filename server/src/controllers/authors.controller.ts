import type { NextFunction, Request, Response } from 'express';
import type { CreateAuthorInput, UpdateAuthorInput } from '../schemas/taxonomy.schema';
import { createAuthor, listAuthors, updateAuthor } from '../services/authors.service';
import { sendSuccess } from '../utils/response';

export async function listAuthorsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const authors = await listAuthors(search);
    sendSuccess(res, authors, 200);
  } catch (error) {
    next(error);
  }
}

export async function createAuthorController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const author = await createAuthor(req.body as CreateAuthorInput);
    sendSuccess(res, { author }, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateAuthorController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const author = await updateAuthor(Number(req.params.id), req.body as UpdateAuthorInput);
    sendSuccess(res, { author }, 200);
  } catch (error) {
    next(error);
  }
}

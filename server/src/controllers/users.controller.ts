import type { NextFunction, Request, Response } from 'express';
import type {
  CreateUserInput,
  ListUsersQuery,
  UpdateUserStatusInput,
} from '../schemas/user.schema';
import { createUser, listUsers, updateUserStatus } from '../services/users.service';
import { unauthorized } from '../utils/errors';
import { sendPaginated, sendSuccess } from '../utils/response';

export async function listUsersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as unknown as ListUsersQuery;
    const { items, meta } = await listUsers(query);
    sendPaginated(res, items, meta, 200);
  } catch (error) {
    next(error);
  }
}

export async function createUserController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await createUser(req.body as CreateUserInput);
    sendSuccess(res, { user }, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateUserStatusController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const targetUserId = Number(req.params.id);
    const body = req.body as UpdateUserStatusInput;
    const user = await updateUserStatus(targetUserId, body.isActive, req.user.userId);
    sendSuccess(res, { user }, 200);
  } catch (error) {
    next(error);
  }
}

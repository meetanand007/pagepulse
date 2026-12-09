import type { NextFunction, Request, Response } from 'express';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema';
import { loginUser, registerStudent } from '../services/auth.service';
import { unauthorized } from '../utils/errors';
import { sendSuccess } from '../utils/response';

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await registerStudent(req.body as RegisterInput);
    sendSuccess(res, result, 201);
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await loginUser(req.body as LoginInput);
    sendSuccess(res, result, 200);
  } catch (error) {
    next(error);
  }
}

export async function meController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    sendSuccess(res, { user: req.user }, 200);
  } catch (error) {
    next(error);
  }
}

export function logoutController(_req: Request, res: Response): void {
  sendSuccess(res, { message: 'Logged out successfully' }, 200);
}

import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../types/auth';
import { badRequest, forbidden, unauthorized } from '../utils/errors';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(forbidden('Insufficient role permissions'));
      return;
    }
    next();
  };
}

export function requireSelfOrStaff(paramKey = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (req.user.role === 'admin' || req.user.role === 'librarian') {
      next();
      return;
    }
    const targetId = Number(req.params[paramKey]);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      next(badRequest('Invalid member identifier'));
      return;
    }
    if (targetId !== req.user.userId) {
      next(forbidden('Students can only access their own records'));
      return;
    }
    next();
  };
}

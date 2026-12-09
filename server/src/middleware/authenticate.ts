import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env';
import { queryOne } from '../db/query';
import type { AuthJwtPayload, SafeUser, UserRole } from '../types/auth';
import { forbidden, unauthorized } from '../utils/errors';

interface UserRow extends RowDataPacket {
  user_id: number;
  full_name: string;
  email: string;
  student_id: string | null;
  department: string | null;
  role: UserRole;
  is_active: number;
  created_at: string;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(unauthorized('Missing or invalid Authorization header'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(unauthorized('Missing access token'));
      return;
    }

    let payload: AuthJwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as AuthJwtPayload;
    } catch {
      next(unauthorized('Invalid or expired access token'));
      return;
    }

    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      next(unauthorized('Invalid token subject'));
      return;
    }

    const row = await queryOne<UserRow>(
      `SELECT user_id, full_name, email, student_id, department, role, is_active, created_at
       FROM users
       WHERE user_id = ?`,
      [userId]
    );

    if (!row) {
      next(unauthorized('User account no longer exists'));
      return;
    }

    if (row.is_active !== 1) {
      next(forbidden('User account is inactive', 'ACCOUNT_INACTIVE'));
      return;
    }

    const safeUser: SafeUser = {
      userId: row.user_id,
      fullName: row.full_name,
      email: row.email,
      studentId: row.student_id,
      department: row.department,
      role: row.role,
      isActive: row.is_active === 1,
      createdAt: String(row.created_at),
    };

    req.user = safeUser;
    next();
  } catch (error) {
    next(error);
  }
}

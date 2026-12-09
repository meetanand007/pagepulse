import bcrypt from 'bcryptjs';
import type { RowDataPacket } from 'mysql2/promise';
import { executeStatement, queryOne, queryRows, type QueryParam } from '../db/query';
import type { CreateUserInput, ListUsersQuery } from '../schemas/user.schema';
import type { SafeUser, UserRole } from '../types/auth';
import { conflict, notFound } from '../utils/errors';
import type { PaginationMeta } from '../utils/response';
import { mapSafeUser } from './auth.service';

interface SafeUserRow extends RowDataPacket {
  user_id: number;
  full_name: string;
  email: string;
  student_id: string | null;
  department: string | null;
  role: UserRole;
  is_active: number;
  created_at: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

export async function listUsers(
  query: ListUsersQuery
): Promise<{ items: SafeUser[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.role) {
    conditions.push('role = ?');
    params.push(query.role);
  }

  if (query.isActive !== undefined) {
    const activeVal = query.isActive === 'true' || query.isActive === '1' ? 1 : 0;
    conditions.push('is_active = ?');
    params.push(activeVal);
  }

  if (query.search && query.search.length > 0) {
    const like = `%${query.search}%`;
    conditions.push('(full_name LIKE ? OR email LIKE ? OR student_id LIKE ?)');
    params.push(like, like, like);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total FROM users ${whereSql}`,
    params
  );
  const total = countRow?.total ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<SafeUserRow>(
    `SELECT user_id, full_name, email, student_id, department, role, is_active, created_at
     FROM users
     ${whereSql}
     ORDER BY created_at DESC, user_id DESC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapSafeUser),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  };
}

export async function createUser(input: CreateUserInput): Promise<SafeUser> {
  const email = input.email.toLowerCase();
  const studentId = input.role === 'student' ? (input.studentId?.trim() ?? null) : null;

  const existing = await queryRows<SafeUserRow>(
    studentId
      ? 'SELECT user_id, email, student_id FROM users WHERE email = ? OR student_id = ?'
      : 'SELECT user_id, email, student_id FROM users WHERE email = ?',
    studentId ? [email, studentId] : [email]
  );

  for (const row of existing) {
    if (row.email.toLowerCase() === email) {
      throw conflict('An account with this email already exists', 'EMAIL_EXISTS');
    }
    if (studentId && row.student_id === studentId) {
      throw conflict('This student ID is already registered', 'STUDENT_ID_EXISTS');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const result = await executeStatement(
    `INSERT INTO users (full_name, email, password_hash, student_id, department, role, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [input.fullName, email, passwordHash, studentId, input.department ?? null, input.role]
  );

  const created = await queryOne<SafeUserRow>(
    `SELECT user_id, full_name, email, student_id, department, role, is_active, created_at
     FROM users
     WHERE user_id = ?`,
    [result.insertId]
  );

  if (!created) {
    throw new Error('Failed to retrieve newly created user');
  }

  return mapSafeUser(created);
}

export async function updateUserStatus(
  targetUserId: number,
  isActive: boolean,
  actingAdminId: number
): Promise<SafeUser> {
  const existing = await queryOne<SafeUserRow>(
    `SELECT user_id, full_name, email, student_id, department, role, is_active, created_at
     FROM users
     WHERE user_id = ?`,
    [targetUserId]
  );

  if (!existing) {
    throw notFound('User account not found', 'USER_NOT_FOUND');
  }

  if (targetUserId === actingAdminId && !isActive) {
    throw conflict('You cannot deactivate your own admin account', 'CANNOT_DEACTIVATE_SELF');
  }

  await executeStatement('UPDATE users SET is_active = ? WHERE user_id = ?', [
    isActive ? 1 : 0,
    targetUserId,
  ]);

  const updated = await queryOne<SafeUserRow>(
    `SELECT user_id, full_name, email, student_id, department, role, is_active, created_at
     FROM users
     WHERE user_id = ?`,
    [targetUserId]
  );

  if (!updated) {
    throw notFound('User account not found', 'USER_NOT_FOUND');
  }

  return mapSafeUser(updated);
}

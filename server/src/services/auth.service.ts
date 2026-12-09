import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env';
import { executeStatement, queryOne, queryRows } from '../db/query';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema';
import type { SafeUser, UserRole } from '../types/auth';
import { conflict, forbidden, unauthorized } from '../utils/errors';

interface UserRecord extends RowDataPacket {
  user_id: number;
  full_name: string;
  email: string;
  password_hash: string;
  student_id: string | null;
  department: string | null;
  role: UserRole;
  is_active: number;
  created_at: string;
}

interface SafeUserRecord extends RowDataPacket {
  user_id: number;
  full_name: string;
  email: string;
  student_id: string | null;
  department: string | null;
  role: UserRole;
  is_active: number;
  created_at: string;
}

export function mapSafeUser(row: SafeUserRecord): SafeUser {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    studentId: row.student_id,
    department: row.department,
    role: row.role,
    isActive: row.is_active === 1,
    createdAt: String(row.created_at),
  };
}

function signAccessToken(user: SafeUser): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: String(user.userId), role: user.role }, env.JWT_SECRET, options);
}

export async function registerStudent(
  input: RegisterInput
): Promise<{ token: string; user: SafeUser }> {
  const email = input.email.toLowerCase();
  const studentId = input.studentId.trim();

  const existing = await queryRows<SafeUserRecord>(
    `SELECT user_id, email, student_id
     FROM users
     WHERE email = ? OR student_id = ?`,
    [email, studentId]
  );

  for (const row of existing) {
    if (row.email.toLowerCase() === email) {
      throw conflict('An account with this email already exists', 'EMAIL_EXISTS');
    }
    if (row.student_id === studentId) {
      throw conflict('This student ID is already registered', 'STUDENT_ID_EXISTS');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const insertResult = await executeStatement(
    `INSERT INTO users (full_name, email, password_hash, student_id, department, role, is_active)
     VALUES (?, ?, ?, ?, ?, 'student', 1)`,
    [input.fullName, email, passwordHash, studentId, input.department ?? null]
  );

  const created = await queryOne<SafeUserRecord>(
    `SELECT user_id, full_name, email, student_id, department, role, is_active, created_at
     FROM users
     WHERE user_id = ?`,
    [insertResult.insertId]
  );

  if (!created) {
    throw new Error('Failed to load newly created student user');
  }

  const user = mapSafeUser(created);
  return { token: signAccessToken(user), user };
}

export async function loginUser(
  input: LoginInput
): Promise<{ token: string; user: SafeUser }> {
  const email = input.email.toLowerCase();

  const record = await queryOne<UserRecord>(
    `SELECT user_id, full_name, email, password_hash, student_id, department, role, is_active, created_at
     FROM users
     WHERE email = ?`,
    [email]
  );

  if (!record) {
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const passwordValid = await bcrypt.compare(input.password, record.password_hash);
  if (!passwordValid) {
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (record.is_active !== 1) {
    throw forbidden('Your account has been deactivated. Contact a library administrator.', 'ACCOUNT_INACTIVE');
  }

  const user = mapSafeUser(record);
  return { token: signAccessToken(user), user };
}

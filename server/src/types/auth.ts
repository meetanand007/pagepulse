export type UserRole = 'admin' | 'librarian' | 'student';

export interface SafeUser {
  userId: number;
  fullName: string;
  email: string;
  studentId: string | null;
  department: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AuthJwtPayload {
  sub: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: SafeUser;
    }
  }
}

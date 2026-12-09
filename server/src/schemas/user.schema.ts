import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  role: z.enum(['admin', 'librarian', 'student']).optional(),
  isActive: z.enum(['true', 'false', '1', '0']).optional(),
});

export const createUserSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    password: z.string().min(8).max(100),
    role: z.enum(['librarian', 'student']),
    studentId: z.string().trim().max(30).optional().nullable(),
    department: z.string().trim().max(100).optional().nullable(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.role === 'student' && (!val.studentId || val.studentId.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['studentId'],
        message: 'Student ID is required for student accounts',
      });
    }
  });

export const userIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const updateUserStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;

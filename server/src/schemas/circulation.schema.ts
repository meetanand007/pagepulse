import { z } from 'zod';

const dateYmdRegex = /^\d{4}-\d{2}-\d{2}$/;

export const listMembersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  department: z.string().trim().max(100).optional(),
  isActive: z.enum(['true', 'false', '1', '0']).optional(),
});

export const updateMemberStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const listLoansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['active', 'overdue', 'returned']).optional(),
  memberId: z.coerce.number().int().positive().optional(),
  from: z.string().regex(dateYmdRegex, 'from must be YYYY-MM-DD').optional(),
  to: z.string().regex(dateYmdRegex, 'to must be YYYY-MM-DD').optional(),
  search: z.string().trim().max(255).optional(),
});

export const listMyLoansQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['active', 'overdue', 'returned']).optional(),
});

export const issueLoanSchema = z
  .object({
    copyId: z.coerce.number().int().positive(),
    memberId: z.coerce.number().int().positive(),
  })
  .strict();

export const returnLoanSchema = z
  .object({
    condition: z.enum(['available', 'maintenance', 'lost']).default('available'),
  })
  .strict()
  .default({ condition: 'available' });

export const checkInVisitSchema = z
  .object({
    memberId: z.coerce.number().int().positive().optional(),
  })
  .strict()
  .default({});

export const listVisitsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  memberId: z.coerce.number().int().positive().optional(),
  from: z.string().regex(dateYmdRegex, 'from must be YYYY-MM-DD').optional(),
  to: z.string().regex(dateYmdRegex, 'to must be YYYY-MM-DD').optional(),
  openOnly: z.enum(['true', 'false']).optional(),
});

export const listMyVisitsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;
export type ListLoansQuery = z.infer<typeof listLoansQuerySchema>;
export type ListMyLoansQuery = z.infer<typeof listMyLoansQuerySchema>;
export type IssueLoanInput = z.infer<typeof issueLoanSchema>;
export type ReturnLoanInput = z.infer<typeof returnLoanSchema>;
export type CheckInVisitInput = z.infer<typeof checkInVisitSchema>;
export type ListVisitsQuery = z.infer<typeof listVisitsQuerySchema>;
export type ListMyVisitsQuery = z.infer<typeof listMyVisitsQuerySchema>;

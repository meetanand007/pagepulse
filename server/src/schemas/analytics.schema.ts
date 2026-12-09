import { z } from 'zod';

const dateYmdRegex = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 730;

function isValidCalendarDate(ymd: string): boolean {
  const [yStr, mStr, dStr] = ymd.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const dateRangeQuerySchema = z
  .object({
    from: z
      .string()
      .regex(dateYmdRegex, 'from must be YYYY-MM-DD')
      .refine(isValidCalendarDate, 'from is not a valid calendar date')
      .optional(),
    to: z
      .string()
      .regex(dateYmdRegex, 'to must be YYYY-MM-DD')
      .refine(isValidCalendarDate, 'to is not a valid calendar date')
      .optional(),
  })
  .superRefine((val, ctx) => {
    if ((val.from && !val.to) || (!val.from && val.to)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Both from and to must be provided together',
      });
      return;
    }
    if (val.from && val.to) {
      if (val.from > val.to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['from'],
          message: 'from date must be earlier than or equal to to date',
        });
        return;
      }
      const diffDays =
        (Date.parse(`${val.to}T00:00:00Z`) - Date.parse(`${val.from}T00:00:00Z`)) /
        (1000 * 60 * 60 * 24);
      if (diffDays > MAX_RANGE_DAYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['to'],
          message: `Date range cannot exceed ${MAX_RANGE_DAYS} days`,
        });
      }
    }
  });

export const loanReportQuerySchema = dateRangeQuerySchema.and(
  z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['active', 'overdue', 'returned']).optional(),
  })
);

export const loanCsvQuerySchema = dateRangeQuerySchema.and(
  z.object({
    status: z.enum(['active', 'overdue', 'returned']).optional(),
  })
);

export const paginationOnlyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const visitReportQuerySchema = dateRangeQuerySchema.and(paginationOnlyQuerySchema);

export type DateRangeQuery = z.infer<typeof dateRangeQuerySchema>;
export type LoanReportQuery = z.infer<typeof loanReportQuerySchema>;
export type LoanCsvQuery = z.infer<typeof loanCsvQuerySchema>;
export type PaginationOnlyQuery = z.infer<typeof paginationOnlyQuerySchema>;
export type VisitReportQuery = z.infer<typeof visitReportQuerySchema>;

import { z } from 'zod';

export const listBooksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(255).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  authorId: z.coerce.number().int().positive().optional(),
  availability: z.enum(['available', 'unavailable']).optional(),
  includeArchived: z.enum(['true', 'false']).optional(),
});

export const createBookSchema = z
  .object({
    isbn: z.string().trim().min(5).max(17),
    title: z.string().trim().min(1).max(255),
    publisher: z.string().trim().max(160).optional().nullable(),
    publicationYear: z.coerce.number().int().min(1450).max(2100).optional().nullable(),
    categoryId: z.coerce.number().int().positive(),
    description: z.string().trim().max(5000).optional().nullable(),
    authorIds: z.array(z.coerce.number().int().positive()).min(1),
  })
  .strict();

export const updateBookSchema = z
  .object({
    isbn: z.string().trim().min(5).max(17).optional(),
    title: z.string().trim().min(1).max(255).optional(),
    publisher: z.string().trim().max(160).optional().nullable(),
    publicationYear: z.coerce.number().int().min(1450).max(2100).optional().nullable(),
    categoryId: z.coerce.number().int().positive().optional(),
    description: z.string().trim().max(5000).optional().nullable(),
    authorIds: z.array(z.coerce.number().int().positive()).min(1).optional(),
  })
  .strict()
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const archiveBookSchema = z
  .object({
    isArchived: z.boolean(),
  })
  .strict();

export const listCopiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(255).optional(),
  bookId: z.coerce.number().int().positive().optional(),
  status: z.enum(['available', 'issued', 'maintenance', 'lost']).optional(),
});

export const createCopySchema = z
  .object({
    accessionNumber: z.string().trim().min(2).max(50),
    status: z.enum(['available', 'maintenance']).default('available'),
  })
  .strict();

export const updateCopyStatusSchema = z
  .object({
    status: z.enum(['available', 'maintenance', 'lost']),
  })
  .strict();

export type ListBooksQuery = z.infer<typeof listBooksQuerySchema>;
export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
export type ArchiveBookInput = z.infer<typeof archiveBookSchema>;
export type ListCopiesQuery = z.infer<typeof listCopiesQuerySchema>;
export type CreateCopyInput = z.infer<typeof createCopySchema>;
export type UpdateCopyStatusInput = z.infer<typeof updateCopyStatusSchema>;

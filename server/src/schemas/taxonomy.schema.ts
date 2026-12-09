import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const createCategorySchema = z
  .object({
    categoryName: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000).optional().nullable(),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    categoryName: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(1000).optional().nullable(),
  })
  .strict()
  .refine((v) => v.categoryName !== undefined || v.description !== undefined, {
    message: 'At least one field must be provided for update',
  });

export const listAuthorsQuerySchema = z.object({
  search: z.string().trim().max(160).optional(),
});

export const createAuthorSchema = z
  .object({
    authorName: z.string().trim().min(2).max(160),
  })
  .strict();

export const updateAuthorSchema = z
  .object({
    authorName: z.string().trim().min(2).max(160),
  })
  .strict();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateAuthorInput = z.infer<typeof createAuthorSchema>;
export type UpdateAuthorInput = z.infer<typeof updateAuthorSchema>;

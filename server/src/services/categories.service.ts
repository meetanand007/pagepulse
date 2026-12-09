import type { RowDataPacket } from 'mysql2/promise';
import { executeStatement, queryOne, queryRows, type QueryParam } from '../db/query';
import type { CreateCategoryInput, UpdateCategoryInput } from '../schemas/taxonomy.schema';
import { conflict, notFound } from '../utils/errors';

export interface CategoryDto {
  categoryId: number;
  categoryName: string;
  description: string | null;
  bookCount: number;
}

interface CategoryRow extends RowDataPacket {
  category_id: number;
  category_name: string;
  description: string | null;
  book_count: number;
}

function mapCategory(row: CategoryRow): CategoryDto {
  return {
    categoryId: row.category_id,
    categoryName: row.category_name,
    description: row.description,
    bookCount: Number(row.book_count),
  };
}

export async function listCategories(): Promise<CategoryDto[]> {
  const rows = await queryRows<CategoryRow>(
    `SELECT c.category_id, c.category_name, c.description, COUNT(b.book_id) AS book_count
     FROM categories c
     LEFT JOIN books b ON b.category_id = c.category_id
     GROUP BY c.category_id, c.category_name, c.description
     ORDER BY c.category_name ASC`
  );
  return rows.map(mapCategory);
}

export async function createCategory(input: CreateCategoryInput): Promise<CategoryDto> {
  const existing = await queryOne<CategoryRow>(
    'SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?)',
    [input.categoryName]
  );
  if (existing) {
    throw conflict('Category with this name already exists', 'CATEGORY_EXISTS');
  }

  const result = await executeStatement(
    'INSERT INTO categories (category_name, description) VALUES (?, ?)',
    [input.categoryName, input.description ?? null]
  );

  const created = await queryOne<CategoryRow>(
    `SELECT c.category_id, c.category_name, c.description, 0 AS book_count
     FROM categories c
     WHERE c.category_id = ?`,
    [result.insertId]
  );
  if (!created) {
    throw new Error('Failed to load created category');
  }
  return mapCategory(created);
}

export async function updateCategory(
  categoryId: number,
  input: UpdateCategoryInput
): Promise<CategoryDto> {
  const existing = await queryOne<CategoryRow>(
    'SELECT category_id, category_name, description FROM categories WHERE category_id = ?',
    [categoryId]
  );
  if (!existing) {
    throw notFound('Category not found', 'CATEGORY_NOT_FOUND');
  }

  if (input.categoryName) {
    const dup = await queryOne<CategoryRow>(
      'SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) AND category_id <> ?',
      [input.categoryName, categoryId]
    );
    if (dup) {
      throw conflict('Another category with this name already exists', 'CATEGORY_EXISTS');
    }
  }

  const sets: string[] = [];
  const params: QueryParam[] = [];
  if (input.categoryName !== undefined) {
    sets.push('category_name = ?');
    params.push(input.categoryName);
  }
  if (input.description !== undefined) {
    sets.push('description = ?');
    params.push(input.description);
  }

  await executeStatement(`UPDATE categories SET ${sets.join(', ')} WHERE category_id = ?`, [
    ...params,
    categoryId,
  ]);

  const updated = await queryOne<CategoryRow>(
    `SELECT c.category_id, c.category_name, c.description, COUNT(b.book_id) AS book_count
     FROM categories c
     LEFT JOIN books b ON b.category_id = c.category_id
     WHERE c.category_id = ?
     GROUP BY c.category_id, c.category_name, c.description`,
    [categoryId]
  );
  if (!updated) {
    throw notFound('Category not found', 'CATEGORY_NOT_FOUND');
  }
  return mapCategory(updated);
}

interface RefCountRow extends RowDataPacket {
  ref_count: number;
}

export async function deleteCategory(categoryId: number): Promise<void> {
  const existing = await queryOne<CategoryRow>(
    'SELECT category_id FROM categories WHERE category_id = ?',
    [categoryId]
  );
  if (!existing) {
    throw notFound('Category not found', 'CATEGORY_NOT_FOUND');
  }

  const refRow = await queryOne<RefCountRow>(
    'SELECT COUNT(*) AS ref_count FROM books WHERE category_id = ?',
    [categoryId]
  );
  if ((refRow?.ref_count ?? 0) > 0) {
    throw conflict(
      'Cannot delete a category that is referenced by existing books',
      'CATEGORY_IN_USE'
    );
  }

  await executeStatement('DELETE FROM categories WHERE category_id = ?', [categoryId]);
}

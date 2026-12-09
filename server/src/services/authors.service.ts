import type { RowDataPacket } from 'mysql2/promise';
import { executeStatement, queryOne, queryRows, type QueryParam } from '../db/query';
import type { CreateAuthorInput, UpdateAuthorInput } from '../schemas/taxonomy.schema';
import { notFound } from '../utils/errors';

export interface AuthorDto {
  authorId: number;
  authorName: string;
  bookCount: number;
}

interface AuthorRow extends RowDataPacket {
  author_id: number;
  author_name: string;
  book_count: number;
}

function mapAuthor(row: AuthorRow): AuthorDto {
  return {
    authorId: row.author_id,
    authorName: row.author_name,
    bookCount: Number(row.book_count),
  };
}

export async function listAuthors(search?: string): Promise<AuthorDto[]> {
  const params: QueryParam[] = [];
  const whereSql = search ? 'WHERE a.author_name LIKE ?' : '';
  if (search) {
    params.push(`%${search}%`);
  }

  const rows = await queryRows<AuthorRow>(
    `SELECT a.author_id, a.author_name, COUNT(ba.book_id) AS book_count
     FROM authors a
     LEFT JOIN book_authors ba ON ba.author_id = a.author_id
     ${whereSql}
     GROUP BY a.author_id, a.author_name
     ORDER BY a.author_name ASC`,
    params
  );
  return rows.map(mapAuthor);
}

export async function createAuthor(input: CreateAuthorInput): Promise<AuthorDto> {
  const result = await executeStatement('INSERT INTO authors (author_name) VALUES (?)', [
    input.authorName,
  ]);
  const created = await queryOne<AuthorRow>(
    'SELECT author_id, author_name, 0 AS book_count FROM authors WHERE author_id = ?',
    [result.insertId]
  );
  if (!created) {
    throw new Error('Failed to load created author');
  }
  return mapAuthor(created);
}

export async function updateAuthor(
  authorId: number,
  input: UpdateAuthorInput
): Promise<AuthorDto> {
  const existing = await queryOne<AuthorRow>(
    'SELECT author_id FROM authors WHERE author_id = ?',
    [authorId]
  );
  if (!existing) {
    throw notFound('Author not found', 'AUTHOR_NOT_FOUND');
  }

  await executeStatement('UPDATE authors SET author_name = ? WHERE author_id = ?', [
    input.authorName,
    authorId,
  ]);

  const updated = await queryOne<AuthorRow>(
    `SELECT a.author_id, a.author_name, COUNT(ba.book_id) AS book_count
     FROM authors a
     LEFT JOIN book_authors ba ON ba.author_id = a.author_id
     WHERE a.author_id = ?
     GROUP BY a.author_id, a.author_name`,
    [authorId]
  );
  if (!updated) {
    throw notFound('Author not found', 'AUTHOR_NOT_FOUND');
  }
  return mapAuthor(updated);
}

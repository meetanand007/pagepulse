import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import {
  executeStatement,
  queryOne,
  queryRows,
  withTransaction,
  type QueryParam,
} from '../db/query';
import type { CreateBookInput, ListBooksQuery, UpdateBookInput } from '../schemas/book.schema';
import type { UserRole } from '../types/auth';
import { conflict, notFound, validationError } from '../utils/errors';
import type { PaginationMeta } from '../utils/response';

export interface BookAuthorItem {
  authorId: number;
  authorName: string;
}

export interface BookDto {
  bookId: number;
  isbn: string;
  title: string;
  publisher: string | null;
  publicationYear: number | null;
  categoryId: number;
  categoryName: string;
  description?: string | null;
  isArchived: boolean;
  authors: string;
  authorList?: BookAuthorItem[];
  totalCopies: number;
  availableCopies: number;
  issuedCopies: number;
  maintenanceCopies: number;
  lostCopies: number;
  createdAt: string;
}

interface BookAvailabilityRow extends RowDataPacket {
  book_id: number;
  isbn: string;
  title: string;
  publisher: string | null;
  publication_year: number | null;
  category_id: number;
  category_name: string;
  is_archived: number;
  authors: string;
  total_copies: number;
  available_copies: number;
  issued_copies: number;
  maintenance_copies: number;
  lost_copies: number;
  created_at: string;
}

interface BookDescRow extends RowDataPacket {
  description: string | null;
}

interface BookAuthorRow extends RowDataPacket {
  author_id: number;
  author_name: string;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapBookRow(row: BookAvailabilityRow): BookDto {
  return {
    bookId: row.book_id,
    isbn: row.isbn,
    title: row.title,
    publisher: row.publisher,
    publicationYear: row.publication_year,
    categoryId: row.category_id,
    categoryName: row.category_name,
    isArchived: row.is_archived === 1,
    authors: row.authors,
    totalCopies: Number(row.total_copies),
    availableCopies: Number(row.available_copies),
    issuedCopies: Number(row.issued_copies),
    maintenanceCopies: Number(row.maintenance_copies),
    lostCopies: Number(row.lost_copies),
    createdAt: String(row.created_at),
  };
}

async function assertCategoryAndAuthorsExist(
  conn: PoolConnection,
  categoryId?: number,
  authorIds?: number[]
): Promise<void> {
  if (categoryId !== undefined) {
    const cat = await queryOne<RowDataPacket>(
      'SELECT category_id FROM categories WHERE category_id = ?',
      [categoryId],
      conn
    );
    if (!cat) {
      throw validationError('Selected category does not exist', 'CATEGORY_NOT_FOUND');
    }
  }

  if (authorIds !== undefined) {
    const uniqueAuthorIds = [...new Set(authorIds)];
    const placeholders = uniqueAuthorIds.map(() => '?').join(', ');
    const rows = await queryRows<RowDataPacket>(
      `SELECT author_id FROM authors WHERE author_id IN (${placeholders})`,
      uniqueAuthorIds,
      conn
    );
    if (rows.length !== uniqueAuthorIds.length) {
      throw validationError('One or more selected authors do not exist', 'AUTHOR_NOT_FOUND');
    }
  }
}

export async function listBooks(
  query: ListBooksQuery,
  requesterRole: UserRole
): Promise<{ items: BookDto[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  const showArchived = requesterRole !== 'student' && query.includeArchived === 'true';
  if (!showArchived) {
    conditions.push('v.is_archived = 0');
  }

  if (query.search && query.search.length > 0) {
    const like = `%${query.search}%`;
    conditions.push('(v.title LIKE ? OR v.isbn LIKE ? OR v.authors LIKE ?)');
    params.push(like, like, like);
  }

  if (query.categoryId !== undefined) {
    conditions.push('v.category_id = ?');
    params.push(query.categoryId);
  }

  if (query.authorId !== undefined) {
    conditions.push(
      'EXISTS (SELECT 1 FROM book_authors ba WHERE ba.book_id = v.book_id AND ba.author_id = ?)'
    );
    params.push(query.authorId);
  }

  if (query.availability === 'available') {
    conditions.push('v.available_copies > 0');
  } else if (query.availability === 'unavailable') {
    conditions.push('v.available_copies = 0');
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total FROM v_book_availability v ${whereSql}`,
    params
  );
  const total = countRow?.total ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<BookAvailabilityRow>(
    `SELECT v.*
     FROM v_book_availability v
     ${whereSql}
     ORDER BY v.title ASC, v.book_id ASC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapBookRow),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
  };
}

export async function getBookById(
  bookId: number,
  requesterRole: UserRole,
  conn?: PoolConnection
): Promise<BookDto> {
  const row = await queryOne<BookAvailabilityRow>(
    'SELECT * FROM v_book_availability WHERE book_id = ?',
    [bookId],
    conn
  );
  if (!row || (requesterRole === 'student' && row.is_archived === 1)) {
    throw notFound('Book not found', 'BOOK_NOT_FOUND');
  }

  const descRow = await queryOne<BookDescRow>(
    'SELECT description FROM books WHERE book_id = ?',
    [bookId],
    conn
  );

  const authorRows = await queryRows<BookAuthorRow>(
    `SELECT a.author_id, a.author_name
     FROM book_authors ba
     INNER JOIN authors a ON a.author_id = ba.author_id
     WHERE ba.book_id = ?
     ORDER BY a.author_name ASC`,
    [bookId],
    conn
  );

  return {
    ...mapBookRow(row),
    description: descRow?.description ?? null,
    authorList: authorRows.map((a) => ({
      authorId: a.author_id,
      authorName: a.author_name,
    })),
  };
}

export async function createBook(input: CreateBookInput): Promise<BookDto> {
  return withTransaction(async (conn) => {
    const existingIsbn = await queryOne<RowDataPacket>(
      'SELECT book_id FROM books WHERE isbn = ?',
      [input.isbn],
      conn
    );
    if (existingIsbn) {
      throw conflict('A book with this ISBN already exists', 'ISBN_EXISTS');
    }

    await assertCategoryAndAuthorsExist(conn, input.categoryId, input.authorIds);

    const insertResult = await executeStatement(
      `INSERT INTO books (isbn, title, publisher, publication_year, category_id, description, is_archived)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [
        input.isbn,
        input.title,
        input.publisher ?? null,
        input.publicationYear ?? null,
        input.categoryId,
        input.description ?? null,
      ],
      conn
    );

    const uniqueAuthorIds = [...new Set(input.authorIds)];
    for (const authorId of uniqueAuthorIds) {
      await executeStatement(
        'INSERT INTO book_authors (book_id, author_id) VALUES (?, ?)',
        [insertResult.insertId, authorId],
        conn
      );
    }

    return getBookById(insertResult.insertId, 'admin', conn);
  });
}

export async function updateBook(bookId: number, input: UpdateBookInput): Promise<BookDto> {
  return withTransaction(async (conn) => {
    const existing = await queryOne<RowDataPacket>(
      'SELECT book_id FROM books WHERE book_id = ? FOR UPDATE',
      [bookId],
      conn
    );
    if (!existing) {
      throw notFound('Book not found', 'BOOK_NOT_FOUND');
    }

    if (input.isbn !== undefined) {
      const dupIsbn = await queryOne<RowDataPacket>(
        'SELECT book_id FROM books WHERE isbn = ? AND book_id <> ?',
        [input.isbn, bookId],
        conn
      );
      if (dupIsbn) {
        throw conflict('Another book with this ISBN already exists', 'ISBN_EXISTS');
      }
    }

    await assertCategoryAndAuthorsExist(conn, input.categoryId, input.authorIds);

    const sets: string[] = [];
    const params: QueryParam[] = [];
    if (input.isbn !== undefined) {
      sets.push('isbn = ?');
      params.push(input.isbn);
    }
    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.publisher !== undefined) {
      sets.push('publisher = ?');
      params.push(input.publisher);
    }
    if (input.publicationYear !== undefined) {
      sets.push('publication_year = ?');
      params.push(input.publicationYear);
    }
    if (input.categoryId !== undefined) {
      sets.push('category_id = ?');
      params.push(input.categoryId);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }

    if (sets.length > 0) {
      await executeStatement(`UPDATE books SET ${sets.join(', ')} WHERE book_id = ?`, [
        ...params,
        bookId,
      ], conn);
    }

    if (input.authorIds !== undefined) {
      await executeStatement('DELETE FROM book_authors WHERE book_id = ?', [bookId], conn);
      const uniqueAuthorIds = [...new Set(input.authorIds)];
      for (const authorId of uniqueAuthorIds) {
        await executeStatement(
          'INSERT INTO book_authors (book_id, author_id) VALUES (?, ?)',
          [bookId, authorId],
          conn
        );
      }
    }

    return getBookById(bookId, 'admin', conn);
  });
}

export async function setBookArchived(bookId: number, isArchived: boolean): Promise<BookDto> {
  return withTransaction(async (conn) => {
    const existing = await queryOne<RowDataPacket>(
      'SELECT book_id FROM books WHERE book_id = ? FOR UPDATE',
      [bookId],
      conn
    );
    if (!existing) {
      throw notFound('Book not found', 'BOOK_NOT_FOUND');
    }

    await executeStatement(
      'UPDATE books SET is_archived = ? WHERE book_id = ?',
      [isArchived ? 1 : 0, bookId],
      conn
    );

    return getBookById(bookId, 'admin', conn);
  });
}

export async function deleteBook(bookId: number): Promise<void> {
  await withTransaction(async (conn) => {
    const existing = await queryOne<RowDataPacket>(
      'SELECT book_id FROM books WHERE book_id = ? FOR UPDATE',
      [bookId],
      conn
    );
    if (!existing) {
      throw notFound('Book not found', 'BOOK_NOT_FOUND');
    }

    const copyCountRow = await queryOne<CountRow>(
      'SELECT COUNT(*) AS total FROM book_copies WHERE book_id = ?',
      [bookId],
      conn
    );
    if ((copyCountRow?.total ?? 0) > 0) {
      throw conflict(
        'Cannot delete a book that has physical copies or circulation history. Archive it instead.',
        'BOOK_HAS_COPIES'
      );
    }

    await executeStatement('DELETE FROM book_authors WHERE book_id = ?', [bookId], conn);
    await executeStatement('DELETE FROM books WHERE book_id = ?', [bookId], conn);
  });
}

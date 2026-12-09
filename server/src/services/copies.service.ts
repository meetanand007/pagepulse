import type { RowDataPacket } from 'mysql2/promise';
import {
  executeStatement,
  queryOne,
  queryRows,
  withTransaction,
  type QueryParam,
} from '../db/query';
import type {
  CreateCopyInput,
  ListCopiesQuery,
  UpdateCopyStatusInput,
} from '../schemas/book.schema';
import { conflict, notFound } from '../utils/errors';
import type { PaginationMeta } from '../utils/response';

export type CopyStatus = 'available' | 'issued' | 'maintenance' | 'lost';

export interface CopyDto {
  copyId: number;
  bookId: number;
  bookTitle: string;
  isbn: string;
  accessionNumber: string;
  status: CopyStatus;
  createdAt: string;
  activeLoanId: number | null;
  borrowerName: string | null;
  dueDate: string | null;
}

interface CopyRow extends RowDataPacket {
  copy_id: number;
  book_id: number;
  book_title: string;
  isbn: string;
  accession_number: string;
  status: CopyStatus;
  created_at: string;
  active_loan_id: number | null;
  borrower_name: string | null;
  due_date: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapCopy(row: CopyRow): CopyDto {
  return {
    copyId: row.copy_id,
    bookId: row.book_id,
    bookTitle: row.book_title,
    isbn: row.isbn,
    accessionNumber: row.accession_number,
    status: row.status,
    createdAt: String(row.created_at),
    activeLoanId: row.active_loan_id,
    borrowerName: row.borrower_name,
    dueDate: row.due_date,
  };
}

export async function listCopiesByBook(bookId: number): Promise<CopyDto[]> {
  const book = await queryOne<RowDataPacket>('SELECT book_id FROM books WHERE book_id = ?', [
    bookId,
  ]);
  if (!book) {
    throw notFound('Book not found', 'BOOK_NOT_FOUND');
  }

  const rows = await queryRows<CopyRow>(
    `SELECT
       bc.copy_id,
       bc.book_id,
       b.title AS book_title,
       b.isbn,
       bc.accession_number,
       bc.status,
       bc.created_at,
       l.loan_id AS active_loan_id,
       m.full_name AS borrower_name,
       l.due_date
     FROM book_copies bc
     INNER JOIN books b ON b.book_id = bc.book_id
     LEFT JOIN loans l ON l.copy_id = bc.copy_id AND l.returned_at IS NULL
     LEFT JOIN users m ON m.user_id = l.member_id
     WHERE bc.book_id = ?
     ORDER BY bc.accession_number ASC`,
    [bookId]
  );

  return rows.map(mapCopy);
}

export async function listAllCopies(
  query: ListCopiesQuery
): Promise<{ items: CopyDto[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.bookId !== undefined) {
    conditions.push('bc.book_id = ?');
    params.push(query.bookId);
  }
  if (query.status !== undefined) {
    conditions.push('bc.status = ?');
    params.push(query.status);
  }
  if (query.search && query.search.length > 0) {
    const like = `%${query.search}%`;
    conditions.push('(bc.accession_number LIKE ? OR b.title LIKE ? OR b.isbn LIKE ?)');
    params.push(like, like, like);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total
     FROM book_copies bc
     INNER JOIN books b ON b.book_id = bc.book_id
     ${whereSql}`,
    params
  );
  const total = countRow?.total ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<CopyRow>(
    `SELECT
       bc.copy_id,
       bc.book_id,
       b.title AS book_title,
       b.isbn,
       bc.accession_number,
       bc.status,
       bc.created_at,
       l.loan_id AS active_loan_id,
       m.full_name AS borrower_name,
       l.due_date
     FROM book_copies bc
     INNER JOIN books b ON b.book_id = bc.book_id
     LEFT JOIN loans l ON l.copy_id = bc.copy_id AND l.returned_at IS NULL
     LEFT JOIN users m ON m.user_id = l.member_id
     ${whereSql}
     ORDER BY bc.copy_id DESC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapCopy),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

export async function createCopy(bookId: number, input: CreateCopyInput): Promise<CopyDto> {
  const book = await queryOne<RowDataPacket>('SELECT book_id FROM books WHERE book_id = ?', [
    bookId,
  ]);
  if (!book) {
    throw notFound('Book not found', 'BOOK_NOT_FOUND');
  }

  const existing = await queryOne<RowDataPacket>(
    'SELECT copy_id FROM book_copies WHERE accession_number = ?',
    [input.accessionNumber]
  );
  if (existing) {
    throw conflict('A copy with this accession number already exists', 'ACCESSION_EXISTS');
  }

  const result = await executeStatement(
    'INSERT INTO book_copies (book_id, accession_number, status) VALUES (?, ?, ?)',
    [bookId, input.accessionNumber, input.status]
  );

  const created = await queryOne<CopyRow>(
    `SELECT
       bc.copy_id,
       bc.book_id,
       b.title AS book_title,
       b.isbn,
       bc.accession_number,
       bc.status,
       bc.created_at,
       NULL AS active_loan_id,
       NULL AS borrower_name,
       NULL AS due_date
     FROM book_copies bc
     INNER JOIN books b ON b.book_id = bc.book_id
     WHERE bc.copy_id = ?`,
    [result.insertId]
  );

  if (!created) {
    throw new Error('Failed to load newly created copy');
  }
  return mapCopy(created);
}

export async function updateCopyStatus(
  copyId: number,
  input: UpdateCopyStatusInput
): Promise<CopyDto> {
  return withTransaction(async (conn) => {
    const copy = await queryOne<RowDataPacket>(
      'SELECT copy_id, status FROM book_copies WHERE copy_id = ? FOR UPDATE',
      [copyId],
      conn
    );
    if (!copy) {
      throw notFound('Book copy not found', 'COPY_NOT_FOUND');
    }

    const activeLoan = await queryOne<RowDataPacket>(
      'SELECT loan_id FROM loans WHERE copy_id = ? AND returned_at IS NULL FOR UPDATE',
      [copyId],
      conn
    );

    if (copy.status === 'issued' || activeLoan) {
      throw conflict(
        'Cannot manually change status of a copy that currently has an active loan; return the loan first.',
        'COPY_HAS_ACTIVE_LOAN'
      );
    }

    await executeStatement(
      'UPDATE book_copies SET status = ? WHERE copy_id = ?',
      [input.status, copyId],
      conn
    );

    const updated = await queryOne<CopyRow>(
      `SELECT
         bc.copy_id,
         bc.book_id,
         b.title AS book_title,
         b.isbn,
         bc.accession_number,
         bc.status,
         bc.created_at,
         NULL AS active_loan_id,
         NULL AS borrower_name,
         NULL AS due_date
       FROM book_copies bc
       INNER JOIN books b ON b.book_id = bc.book_id
       WHERE bc.copy_id = ?`,
      [copyId],
      conn
    );
    if (!updated) {
      throw notFound('Book copy not found', 'COPY_NOT_FOUND');
    }
    return mapCopy(updated);
  });
}

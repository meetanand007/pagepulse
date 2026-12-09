import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import {
  executeStatement,
  queryOne,
  queryRows,
  withTransaction,
  type QueryParam,
} from '../db/query';
import type { ListLoansQuery } from '../schemas/circulation.schema';
import { conflict, notFound, validationError } from '../utils/errors';
import type { PaginationMeta } from '../utils/response';

export interface LoanDto {
  loanId: number;
  copyId: number;
  accessionNumber: string;
  bookId: number;
  isbn: string;
  title: string;
  categoryName: string;
  memberId: number;
  memberName: string;
  studentId: string | null;
  department: string | null;
  issuedBy: number;
  issuedByName: string;
  issueDate: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: number;
  isOverdue: boolean;
  daysOverdue: number;
  daysRemaining: number | null;
}

interface LoanRow extends RowDataPacket {
  loan_id: number;
  copy_id: number;
  accession_number: string;
  book_id: number;
  isbn: string;
  title: string;
  category_name: string;
  member_id: number;
  member_name: string;
  student_id: string | null;
  department: string | null;
  issued_by: number;
  issued_by_name: string;
  issue_date: string;
  due_date: string;
  returned_at: string | null;
  renewal_count: number;
  is_overdue: number;
  days_overdue: number;
  days_remaining: number | null;
}

interface MemberLockRow extends RowDataPacket {
  user_id: number;
  role: string;
  is_active: number;
}

interface ActiveLoanLockRow extends RowDataPacket {
  loan_id: number;
  is_overdue: number;
}

interface CopyLockRow extends RowDataPacket {
  copy_id: number;
  status: string;
  is_archived: number;
}

interface LoanLockRow extends RowDataPacket {
  loan_id: number;
  copy_id: number;
  member_id: number;
  due_date: string;
  returned_at: string | null;
  renewal_count: number;
  is_overdue: number;
}

interface CountRow extends RowDataPacket {
  total: number;
}

const LOAN_SELECT_SQL = `
  SELECT
    l.loan_id,
    l.copy_id,
    bc.accession_number,
    b.book_id,
    b.isbn,
    b.title,
    c.category_name,
    l.member_id,
    m.full_name AS member_name,
    m.student_id,
    m.department,
    l.issued_by,
    s.full_name AS issued_by_name,
    CAST(l.issue_date AS CHAR) AS issue_date,
    CAST(l.due_date AS CHAR) AS due_date,
    l.returned_at,
    l.renewal_count,
    CASE WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue,
    CASE
      WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN DATEDIFF(CURDATE(), l.due_date)
      ELSE 0
    END AS days_overdue,
    CASE
      WHEN l.returned_at IS NULL THEN DATEDIFF(l.due_date, CURDATE())
      ELSE NULL
    END AS days_remaining
  FROM loans l
  INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
  INNER JOIN books b        ON b.book_id = bc.book_id
  INNER JOIN categories c   ON c.category_id = b.category_id
  INNER JOIN users m        ON m.user_id = l.member_id
  INNER JOIN users s        ON s.user_id = l.issued_by
`;

function mapLoan(row: LoanRow): LoanDto {
  return {
    loanId: row.loan_id,
    copyId: row.copy_id,
    accessionNumber: row.accession_number,
    bookId: row.book_id,
    isbn: row.isbn,
    title: row.title,
    categoryName: row.category_name,
    memberId: row.member_id,
    memberName: row.member_name,
    studentId: row.student_id,
    department: row.department,
    issuedBy: row.issued_by,
    issuedByName: row.issued_by_name,
    issueDate: String(row.issue_date),
    dueDate: String(row.due_date),
    returnedAt: row.returned_at ? String(row.returned_at) : null,
    renewalCount: Number(row.renewal_count),
    isOverdue: row.is_overdue === 1,
    daysOverdue: Number(row.days_overdue),
    daysRemaining: row.days_remaining !== null ? Number(row.days_remaining) : null,
  };
}

async function getLoanById(loanId: number, conn?: PoolConnection): Promise<LoanDto> {
  const row = await queryOne<LoanRow>(
    `${LOAN_SELECT_SQL} WHERE l.loan_id = ?`,
    [loanId],
    conn
  );
  if (!row) {
    throw notFound('Loan record not found', 'LOAN_NOT_FOUND');
  }
  return mapLoan(row);
}

export async function listLoans(
  query: ListLoansQuery
): Promise<{ items: LoanDto[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.status === 'active') {
    conditions.push('l.returned_at IS NULL');
  } else if (query.status === 'overdue') {
    conditions.push('l.returned_at IS NULL AND l.due_date < CURDATE()');
  } else if (query.status === 'returned') {
    conditions.push('l.returned_at IS NOT NULL');
  }

  if (query.memberId !== undefined) {
    conditions.push('l.member_id = ?');
    params.push(query.memberId);
  }

  if (query.from !== undefined) {
    conditions.push('l.issue_date >= ?');
    params.push(query.from);
  }

  if (query.to !== undefined) {
    conditions.push('l.issue_date <= ?');
    params.push(query.to);
  }

  if (query.search && query.search.length > 0) {
    const like = `%${query.search}%`;
    conditions.push(
      '(b.title LIKE ? OR bc.accession_number LIKE ? OR m.full_name LIKE ? OR m.student_id LIKE ?)'
    );
    params.push(like, like, like, like);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total
     FROM loans l
     INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
     INNER JOIN books b        ON b.book_id = bc.book_id
     INNER JOIN users m        ON m.user_id = l.member_id
     ${whereSql}`,
    params
  );
  const total = countRow?.total ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<LoanRow>(
    `${LOAN_SELECT_SQL}
     ${whereSql}
     ORDER BY l.returned_at IS NOT NULL ASC, l.due_date ASC, l.loan_id DESC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapLoan),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

export async function issueLoan(
  copyId: number,
  memberId: number,
  issuedBy: number
): Promise<LoanDto> {
  return withTransaction(async (conn) => {
    // 1. Lock member row first to serialize concurrent issues for the same student
    const member = await queryOne<MemberLockRow>(
      'SELECT user_id, role, is_active FROM users WHERE user_id = ? FOR UPDATE',
      [memberId],
      conn
    );
    if (!member) {
      throw notFound('Member not found', 'MEMBER_NOT_FOUND');
    }
    if (member.role !== 'student') {
      throw validationError('Loans can only be issued to student accounts', 'NOT_A_STUDENT');
    }
    if (member.is_active !== 1) {
      throw conflict('Cannot issue a loan to an inactive member', 'MEMBER_INACTIVE');
    }

    // 2. Lock member's active loans and verify cap (< 3) and zero overdue loans
    const activeLoans = await queryRows<ActiveLoanLockRow>(
      `SELECT loan_id, CASE WHEN due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue
       FROM loans
       WHERE member_id = ? AND returned_at IS NULL
       FOR UPDATE`,
      [memberId],
      conn
    );

    if (activeLoans.some((loan) => loan.is_overdue === 1)) {
      throw conflict(
        'Member has overdue loans and cannot borrow until overdue items are returned',
        'MEMBER_HAS_OVERDUE_LOANS'
      );
    }

    if (activeLoans.length >= 3) {
      throw conflict(
        'Member has reached the maximum limit of 3 active loans',
        'LOAN_LIMIT_REACHED'
      );
    }

    // 3. Lock target copy and verify availability & non-archived title
    const copy = await queryOne<CopyLockRow>(
      `SELECT bc.copy_id, bc.status, b.is_archived
       FROM book_copies bc
       INNER JOIN books b ON b.book_id = bc.book_id
       WHERE bc.copy_id = ?
       FOR UPDATE`,
      [copyId],
      conn
    );
    if (!copy) {
      throw notFound('Book copy not found', 'COPY_NOT_FOUND');
    }
    if (copy.is_archived === 1) {
      throw conflict('Cannot issue a copy belonging to an archived book', 'BOOK_ARCHIVED');
    }
    if (copy.status !== 'available') {
      throw conflict(
        `Copy is not available for issue (current status: ${copy.status})`,
        'COPY_NOT_AVAILABLE'
      );
    }

    // 4. Insert 14-day loan and mark copy as issued
    const result = await executeStatement(
      `INSERT INTO loans (copy_id, member_id, issued_by, issue_date, due_date, returned_at, renewal_count)
       VALUES (?, ?, ?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY), NULL, 0)`,
      [copyId, memberId, issuedBy],
      conn
    );

    await executeStatement(
      "UPDATE book_copies SET status = 'issued' WHERE copy_id = ?",
      [copyId],
      conn
    );

    return getLoanById(result.insertId, conn);
  });
}

export async function returnLoan(
  loanId: number,
  condition: 'available' | 'maintenance' | 'lost' = 'available'
): Promise<LoanDto> {
  return withTransaction(async (conn) => {
    const loan = await queryOne<LoanLockRow>(
      `SELECT loan_id, copy_id, member_id, CAST(due_date AS CHAR) AS due_date, returned_at, renewal_count, 0 AS is_overdue
       FROM loans
       WHERE loan_id = ?
       FOR UPDATE`,
      [loanId],
      conn
    );
    if (!loan) {
      throw notFound('Loan record not found', 'LOAN_NOT_FOUND');
    }
    if (loan.returned_at !== null) {
      throw conflict('This loan has already been returned', 'LOAN_ALREADY_RETURNED');
    }

    await queryOne<RowDataPacket>(
      'SELECT copy_id FROM book_copies WHERE copy_id = ? FOR UPDATE',
      [loan.copy_id],
      conn
    );

    await executeStatement('UPDATE loans SET returned_at = NOW() WHERE loan_id = ?', [loanId], conn);
    await executeStatement(
      'UPDATE book_copies SET status = ? WHERE copy_id = ?',
      [condition, loan.copy_id],
      conn
    );

    return getLoanById(loanId, conn);
  });
}

export async function renewLoan(loanId: number): Promise<LoanDto> {
  return withTransaction(async (conn) => {
    const loan = await queryOne<LoanLockRow>(
      `SELECT
         loan_id,
         copy_id,
         member_id,
         CAST(due_date AS CHAR) AS due_date,
         returned_at,
         renewal_count,
         CASE WHEN due_date < CURDATE() THEN 1 ELSE 0 END AS is_overdue
       FROM loans
       WHERE loan_id = ?
       FOR UPDATE`,
      [loanId],
      conn
    );
    if (!loan) {
      throw notFound('Loan record not found', 'LOAN_NOT_FOUND');
    }
    if (loan.returned_at !== null) {
      throw conflict('Cannot renew a loan that has already been returned', 'LOAN_ALREADY_RETURNED');
    }
    if (loan.is_overdue === 1) {
      throw conflict('Overdue loans cannot be renewed', 'LOAN_OVERDUE');
    }
    if (loan.renewal_count >= 2) {
      throw conflict('Maximum renewal limit of 2 has been reached', 'RENEWAL_LIMIT_REACHED');
    }

    const member = await queryOne<MemberLockRow>(
      'SELECT user_id, role, is_active FROM users WHERE user_id = ? FOR UPDATE',
      [loan.member_id],
      conn
    );
    if (!member || member.is_active !== 1) {
      throw conflict('Cannot renew a loan for an inactive member', 'MEMBER_INACTIVE');
    }

    const otherOverdue = await queryOne<CountRow>(
      `SELECT COUNT(*) AS total
       FROM loans
       WHERE member_id = ? AND returned_at IS NULL AND due_date < CURDATE()
       FOR UPDATE`,
      [loan.member_id],
      conn
    );
    if ((otherOverdue?.total ?? 0) > 0) {
      throw conflict(
        'Member has overdue loans and cannot renew until overdue items are returned',
        'MEMBER_HAS_OVERDUE_LOANS'
      );
    }

    await executeStatement(
      `UPDATE loans
       SET due_date = DATE_ADD(due_date, INTERVAL 7 DAY),
           renewal_count = renewal_count + 1
       WHERE loan_id = ?`,
      [loanId],
      conn
    );

    return getLoanById(loanId, conn);
  });
}

import type { RowDataPacket } from 'mysql2/promise';
import { queryOne, queryRows, type QueryParam } from '../db/query';
import type {
  LoanCsvQuery,
  LoanReportQuery,
  PaginationOnlyQuery,
  VisitReportQuery,
} from '../schemas/analytics.schema';
import type { PaginationMeta } from '../utils/response';

export interface LoanReportItem {
  loanId: number;
  memberId: number;
  memberName: string;
  studentId: string | null;
  department: string | null;
  bookId: number;
  title: string;
  isbn: string;
  accessionNumber: string;
  issueDate: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: number;
  status: 'active' | 'overdue' | 'returned';
  daysOverdue: number;
}

export interface OverdueReportItem {
  loanId: number;
  copyId: number;
  accessionNumber: string;
  bookId: number;
  isbn: string;
  title: string;
  categoryName: string;
  memberId: number;
  memberName: string;
  memberStudentId: string | null;
  memberDepartment: string | null;
  issuedByName: string;
  issueDate: string;
  dueDate: string;
  renewalCount: number;
  daysOverdue: number;
}

export interface MonthlyReportItem {
  month: string;
  label: string;
  loanCount: number;
  returnedCount: number;
  activeCount: number;
  uniqueBorrowers: number;
  visitCount: number;
}

export interface CategoryReportItem {
  categoryId: number;
  categoryName: string;
  totalTitles: number;
  totalCopies: number;
  totalLoans: number;
}

export interface VisitReportItem {
  visitId: number;
  memberId: number;
  memberName: string;
  studentId: string | null;
  department: string | null;
  checkIn: string;
  checkOut: string | null;
  durationMinutes: number | null;
}

interface LoanReportRow extends RowDataPacket {
  loan_id: number;
  member_id: number;
  member_name: string;
  student_id: string | null;
  department: string | null;
  book_id: number;
  title: string;
  isbn: string;
  accession_number: string;
  issue_date: string;
  due_date: string;
  returned_at: string | null;
  renewal_count: number;
  loan_status: 'active' | 'overdue' | 'returned';
  days_overdue: number;
}

interface OverdueViewRow extends RowDataPacket {
  loan_id: number;
  copy_id: number;
  accession_number: string;
  book_id: number;
  isbn: string;
  title: string;
  category_name: string;
  member_id: number;
  member_name: string;
  member_student_id: string | null;
  member_department: string | null;
  issued_by_name: string;
  issue_date: string;
  due_date: string;
  renewal_count: number;
  days_overdue: number;
}

interface MonthlyReportRow extends RowDataPacket {
  month_key: string;
  month_label: string;
  loan_count: number;
  returned_count: number;
  active_count: number;
  unique_borrowers: number;
  visit_count: number;
}

interface CategoryReportRow extends RowDataPacket {
  category_id: number;
  category_name: string;
  total_titles: number;
  total_copies: number;
  total_loans: number;
}

interface VisitReportRow extends RowDataPacket {
  visit_id: number;
  member_id: number;
  member_name: string;
  student_id: string | null;
  department: string | null;
  check_in: string;
  check_out: string | null;
  duration_minutes: number | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function buildLoanFilters(query: {
  from?: string;
  to?: string;
  status?: 'active' | 'overdue' | 'returned';
}): { whereSql: string; params: QueryParam[] } {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.from && query.to) {
    conditions.push('l.issue_date BETWEEN ? AND ?');
    params.push(query.from, query.to);
  }
  if (query.status === 'active') {
    conditions.push('l.returned_at IS NULL');
  } else if (query.status === 'overdue') {
    conditions.push('l.returned_at IS NULL AND l.due_date < CURDATE()');
  } else if (query.status === 'returned') {
    conditions.push('l.returned_at IS NOT NULL');
  }

  return {
    whereSql: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function mapLoanReportRow(row: LoanReportRow): LoanReportItem {
  return {
    loanId: row.loan_id,
    memberId: row.member_id,
    memberName: row.member_name,
    studentId: row.student_id,
    department: row.department,
    bookId: row.book_id,
    title: row.title,
    isbn: row.isbn,
    accessionNumber: row.accession_number,
    issueDate: String(row.issue_date),
    dueDate: String(row.due_date),
    returnedAt: row.returned_at ? String(row.returned_at) : null,
    renewalCount: Number(row.renewal_count),
    status: row.loan_status,
    daysOverdue: Number(row.days_overdue),
  };
}

export async function getLoansReport(
  query: LoanReportQuery
): Promise<{ items: LoanReportItem[]; meta: PaginationMeta }> {
  const { whereSql, params } = buildLoanFilters(query);

  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total FROM loans l ${whereSql}`,
    params
  );
  const total = Number(countRow?.total ?? 0);
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<LoanReportRow>(
    `SELECT
       l.loan_id,
       l.member_id,
       u.full_name AS member_name,
       u.student_id,
       u.department,
       b.book_id,
       b.title,
       b.isbn,
       bc.accession_number,
       CAST(l.issue_date AS CHAR) AS issue_date,
       CAST(l.due_date AS CHAR) AS due_date,
       l.returned_at,
       l.renewal_count,
       CASE
         WHEN l.returned_at IS NOT NULL THEN 'returned'
         WHEN l.due_date < CURDATE() THEN 'overdue'
         ELSE 'active'
       END AS loan_status,
       CASE
         WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN DATEDIFF(CURDATE(), l.due_date)
         ELSE 0
       END AS days_overdue
     FROM loans l
     INNER JOIN users u        ON u.user_id = l.member_id
     INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
     INNER JOIN books b        ON b.book_id = bc.book_id
     ${whereSql}
     ORDER BY l.issue_date DESC, l.loan_id DESC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapLoanReportRow),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

export async function getOverdueReport(
  query: PaginationOnlyQuery
): Promise<{ items: OverdueReportItem[]; meta: PaginationMeta }> {
  const countRow = await queryOne<CountRow>('SELECT COUNT(*) AS total FROM v_overdue_loans');
  const total = Number(countRow?.total ?? 0);
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<OverdueViewRow>(
    `SELECT
       loan_id,
       copy_id,
       accession_number,
       book_id,
       isbn,
       title,
       category_name,
       member_id,
       member_name,
       member_student_id,
       member_department,
       issued_by_name,
       CAST(issue_date AS CHAR) AS issue_date,
       CAST(due_date AS CHAR) AS due_date,
       renewal_count,
       days_overdue
     FROM v_overdue_loans
     LIMIT ? OFFSET ?`,
    [query.limit, offset]
  );

  return {
    items: rows.map((row) => ({
      loanId: row.loan_id,
      copyId: row.copy_id,
      accessionNumber: row.accession_number,
      bookId: row.book_id,
      isbn: row.isbn,
      title: row.title,
      categoryName: row.category_name,
      memberId: row.member_id,
      memberName: row.member_name,
      memberStudentId: row.member_student_id,
      memberDepartment: row.member_department,
      issuedByName: row.issued_by_name,
      issueDate: String(row.issue_date),
      dueDate: String(row.due_date),
      renewalCount: Number(row.renewal_count),
      daysOverdue: Number(row.days_overdue),
    })),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

export async function getMonthlyReport(from?: string, to?: string): Promise<MonthlyReportItem[]> {
  if (!from || !to) {
    const rows = await queryRows<MonthlyReportRow>(
      `SELECT
         m.month_key,
         m.month_label,
         COALESCE(mb.loan_count, 0) AS loan_count,
         COALESCE(mb.returned_count, 0) AS returned_count,
         COALESCE(mb.active_count, 0) AS active_count,
         COALESCE(mb.unique_borrowers, 0) AS unique_borrowers,
         COALESCE(mv.visit_count, 0) AS visit_count
       FROM (
         SELECT month_key, month_label FROM v_monthly_borrowing
         UNION
         SELECT DATE_FORMAT(check_in, '%Y-%m') AS month_key, DATE_FORMAT(check_in, '%b %Y') AS month_label
         FROM visits
       ) m
       LEFT JOIN v_monthly_borrowing mb ON mb.month_key = m.month_key
       LEFT JOIN (
         SELECT DATE_FORMAT(check_in, '%Y-%m') AS month_key, COUNT(*) AS visit_count
         FROM visits
         GROUP BY DATE_FORMAT(check_in, '%Y-%m')
       ) mv ON mv.month_key = m.month_key
       ORDER BY m.month_key ASC`
    );

    return rows.map((row) => ({
      month: row.month_key,
      label: row.month_label,
      loanCount: Number(row.loan_count),
      returnedCount: Number(row.returned_count),
      activeCount: Number(row.active_count),
      uniqueBorrowers: Number(row.unique_borrowers),
      visitCount: Number(row.visit_count),
    }));
  }

  const rows = await queryRows<MonthlyReportRow>(
    `SELECT
       m.month_key,
       m.month_label,
       COALESCE(ln.loan_count, 0) AS loan_count,
       COALESCE(ln.returned_count, 0) AS returned_count,
       COALESCE(ln.active_count, 0) AS active_count,
       COALESCE(ln.unique_borrowers, 0) AS unique_borrowers,
       COALESCE(vs.visit_count, 0) AS visit_count
     FROM (
       SELECT DATE_FORMAT(issue_date, '%Y-%m') AS month_key, DATE_FORMAT(issue_date, '%b %Y') AS month_label
       FROM loans
       WHERE issue_date BETWEEN ? AND ?
       UNION
       SELECT DATE_FORMAT(check_in, '%Y-%m') AS month_key, DATE_FORMAT(check_in, '%b %Y') AS month_label
       FROM visits
       WHERE check_in >= CONCAT(?, ' 00:00:00')
         AND check_in < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY)
     ) m
     LEFT JOIN (
       SELECT
         DATE_FORMAT(issue_date, '%Y-%m') AS month_key,
         COUNT(*) AS loan_count,
         SUM(CASE WHEN returned_at IS NOT NULL THEN 1 ELSE 0 END) AS returned_count,
         SUM(CASE WHEN returned_at IS NULL THEN 1 ELSE 0 END) AS active_count,
         COUNT(DISTINCT member_id) AS unique_borrowers
       FROM loans
       WHERE issue_date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(issue_date, '%Y-%m')
     ) ln ON ln.month_key = m.month_key
     LEFT JOIN (
       SELECT
         DATE_FORMAT(check_in, '%Y-%m') AS month_key,
         COUNT(*) AS visit_count
       FROM visits
       WHERE check_in >= CONCAT(?, ' 00:00:00')
         AND check_in < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY)
       GROUP BY DATE_FORMAT(check_in, '%Y-%m')
     ) vs ON vs.month_key = m.month_key
     ORDER BY m.month_key ASC`,
    [from, to, from, to, from, to, from, to]
  );

  return rows.map((row) => ({
    month: row.month_key,
    label: row.month_label,
    loanCount: Number(row.loan_count),
    returnedCount: Number(row.returned_count),
    activeCount: Number(row.active_count),
    uniqueBorrowers: Number(row.unique_borrowers),
    visitCount: Number(row.visit_count),
  }));
}

export async function getCategoriesReport(
  from?: string,
  to?: string
): Promise<CategoryReportItem[]> {
  if (!from || !to) {
    const rows = await queryRows<CategoryReportRow>(
      `SELECT category_id, category_name, total_titles, total_copies, total_loans
       FROM v_category_borrowing`
    );
    return rows.map((row) => ({
      categoryId: row.category_id,
      categoryName: row.category_name,
      totalTitles: Number(row.total_titles),
      totalCopies: Number(row.total_copies),
      totalLoans: Number(row.total_loans),
    }));
  }

  const rows = await queryRows<CategoryReportRow>(
    `SELECT
       c.category_id,
       c.category_name,
       COUNT(DISTINCT CASE WHEN b.is_archived = 0 THEN b.book_id END) AS total_titles,
       COUNT(DISTINCT bc.copy_id) AS total_copies,
       COUNT(DISTINCT CASE
         WHEN b.is_archived = 0 AND l.issue_date BETWEEN ? AND ? THEN l.loan_id
       END) AS total_loans
     FROM categories c
     LEFT JOIN books b        ON b.category_id = c.category_id
     LEFT JOIN book_copies bc ON bc.book_id = b.book_id
     LEFT JOIN loans l        ON l.copy_id = bc.copy_id
     GROUP BY c.category_id, c.category_name
     ORDER BY total_loans DESC, c.category_name ASC`,
    [from, to]
  );

  return rows.map((row) => ({
    categoryId: row.category_id,
    categoryName: row.category_name,
    totalTitles: Number(row.total_titles),
    totalCopies: Number(row.total_copies),
    totalLoans: Number(row.total_loans),
  }));
}

export async function getVisitsReport(
  query: VisitReportQuery
): Promise<{ items: VisitReportItem[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.from && query.to) {
    conditions.push("v.check_in >= CONCAT(?, ' 00:00:00')");
    conditions.push("v.check_in < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY)");
    params.push(query.from, query.to);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total FROM visits v ${whereSql}`,
    params
  );
  const total = Number(countRow?.total ?? 0);
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<VisitReportRow>(
    `SELECT
       v.visit_id,
       v.member_id,
       u.full_name AS member_name,
       u.student_id,
       u.department,
       v.check_in,
       v.check_out,
       CASE
         WHEN v.check_out IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, v.check_in, v.check_out)
         ELSE NULL
       END AS duration_minutes
     FROM visits v
     INNER JOIN users u ON u.user_id = v.member_id
     ${whereSql}
     ORDER BY v.check_in DESC, v.visit_id DESC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map((row) => ({
      visitId: row.visit_id,
      memberId: row.member_id,
      memberName: row.member_name,
      studentId: row.student_id,
      department: row.department,
      checkIn: String(row.check_in),
      checkOut: row.check_out ? String(row.check_out) : null,
      durationMinutes: row.duration_minutes !== null ? Number(row.duration_minutes) : null,
    })),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function exportLoansCsv(query: LoanCsvQuery): Promise<string> {
  const { whereSql, params } = buildLoanFilters(query);

  const rows = await queryRows<LoanReportRow>(
    `SELECT
       l.loan_id,
       l.member_id,
       u.full_name AS member_name,
       u.student_id,
       u.department,
       b.book_id,
       b.title,
       b.isbn,
       bc.accession_number,
       CAST(l.issue_date AS CHAR) AS issue_date,
       CAST(l.due_date AS CHAR) AS due_date,
       l.returned_at,
       l.renewal_count,
       CASE
         WHEN l.returned_at IS NOT NULL THEN 'returned'
         WHEN l.due_date < CURDATE() THEN 'overdue'
         ELSE 'active'
       END AS loan_status,
       CASE
         WHEN l.returned_at IS NULL AND l.due_date < CURDATE() THEN DATEDIFF(CURDATE(), l.due_date)
         ELSE 0
       END AS days_overdue
     FROM loans l
     INNER JOIN users u        ON u.user_id = l.member_id
     INNER JOIN book_copies bc ON bc.copy_id = l.copy_id
     INNER JOIN books b        ON b.book_id = bc.book_id
     ${whereSql}
     ORDER BY l.issue_date DESC, l.loan_id DESC
     LIMIT 10000`,
    params
  );

  const header = [
    'Loan ID',
    'Member Name',
    'Student ID',
    'Department',
    'Book Title',
    'ISBN',
    'Accession Number',
    'Issue Date',
    'Due Date',
    'Returned At',
    'Renewal Count',
    'Status',
    'Days Overdue',
  ].join(',');

  const lines = rows.map((row) => {
    const item = mapLoanReportRow(row);
    return [
      escapeCsvCell(item.loanId),
      escapeCsvCell(item.memberName),
      escapeCsvCell(item.studentId),
      escapeCsvCell(item.department),
      escapeCsvCell(item.title),
      escapeCsvCell(item.isbn),
      escapeCsvCell(item.accessionNumber),
      escapeCsvCell(item.issueDate),
      escapeCsvCell(item.dueDate),
      escapeCsvCell(item.returnedAt),
      escapeCsvCell(item.renewalCount),
      escapeCsvCell(item.status),
      escapeCsvCell(item.daysOverdue),
    ].join(',');
  });

  return [header, ...lines].join('\r\n');
}

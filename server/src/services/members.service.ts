import type { RowDataPacket } from 'mysql2/promise';
import { executeStatement, queryOne, queryRows, type QueryParam } from '../db/query';
import type { ListMembersQuery } from '../schemas/circulation.schema';
import { notFound } from '../utils/errors';
import type { PaginationMeta } from '../utils/response';

export interface MemberDto {
  memberId: number;
  fullName: string;
  email: string;
  studentId: string | null;
  department: string | null;
  isActive: boolean;
  totalLoans: number;
  activeLoans: number;
  overdueLoans: number;
  remainingLoanQuota: number;
  lastLoanDate: string | null;
  totalVisits: number;
  openVisits: number;
  lastVisitAt: string | null;
}

interface MemberRow extends RowDataPacket {
  member_id: number;
  full_name: string;
  email: string;
  student_id: string | null;
  department: string | null;
  is_active: number;
  total_loans: number;
  active_loans: number;
  overdue_loans: number;
  last_loan_date: string | null;
  total_visits: number;
  open_visits: number;
  last_visit_at: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapMember(row: MemberRow): MemberDto {
  const activeLoans = Number(row.active_loans);
  return {
    memberId: row.member_id,
    fullName: row.full_name,
    email: row.email,
    studentId: row.student_id,
    department: row.department,
    isActive: row.is_active === 1,
    totalLoans: Number(row.total_loans),
    activeLoans,
    overdueLoans: Number(row.overdue_loans),
    remainingLoanQuota: Math.max(0, 3 - activeLoans),
    lastLoanDate: row.last_loan_date ? String(row.last_loan_date) : null,
    totalVisits: Number(row.total_visits),
    openVisits: Number(row.open_visits),
    lastVisitAt: row.last_visit_at ? String(row.last_visit_at) : null,
  };
}

export async function listMembers(
  query: ListMembersQuery
): Promise<{ items: MemberDto[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.isActive !== undefined) {
    const activeVal = query.isActive === 'true' || query.isActive === '1' ? 1 : 0;
    conditions.push('is_active = ?');
    params.push(activeVal);
  }

  if (query.department && query.department.length > 0) {
    conditions.push('department = ?');
    params.push(query.department);
  }

  if (query.search && query.search.length > 0) {
    const like = `%${query.search}%`;
    conditions.push('(full_name LIKE ? OR email LIKE ? OR student_id LIKE ?)');
    params.push(like, like, like);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total FROM v_member_activity ${whereSql}`,
    params
  );
  const total = countRow?.total ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<MemberRow>(
    `SELECT *
     FROM v_member_activity
     ${whereSql}
     ORDER BY full_name ASC, member_id ASC
     LIMIT ? OFFSET ?`,
    [...params, query.limit, offset]
  );

  return {
    items: rows.map(mapMember),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

export async function getMemberById(memberId: number): Promise<MemberDto> {
  const row = await queryOne<MemberRow>(
    'SELECT * FROM v_member_activity WHERE member_id = ?',
    [memberId]
  );
  if (!row) {
    throw notFound('Student member not found', 'MEMBER_NOT_FOUND');
  }
  return mapMember(row);
}

export async function updateMemberStatus(memberId: number, isActive: boolean): Promise<MemberDto> {
  const existing = await queryOne<RowDataPacket>(
    "SELECT user_id FROM users WHERE user_id = ? AND role = 'student'",
    [memberId]
  );
  if (!existing) {
    throw notFound('Student member not found', 'MEMBER_NOT_FOUND');
  }

  await executeStatement('UPDATE users SET is_active = ? WHERE user_id = ?', [
    isActive ? 1 : 0,
    memberId,
  ]);

  return getMemberById(memberId);
}

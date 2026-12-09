import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import {
  executeStatement,
  queryOne,
  queryRows,
  withTransaction,
  type QueryParam,
} from '../db/query';
import type { ListVisitsQuery } from '../schemas/circulation.schema';
import type { SafeUser } from '../types/auth';
import { conflict, forbidden, notFound, validationError } from '../utils/errors';
import type { PaginationMeta } from '../utils/response';

export interface VisitDto {
  visitId: number;
  memberId: number;
  memberName: string;
  studentId: string | null;
  department: string | null;
  checkIn: string;
  checkOut: string | null;
  durationMinutes: number | null;
}

interface VisitRow extends RowDataPacket {
  visit_id: number;
  member_id: number;
  member_name: string;
  student_id: string | null;
  department: string | null;
  check_in: string;
  check_out: string | null;
  duration_minutes: number | null;
}

interface MemberLockRow extends RowDataPacket {
  user_id: number;
  role: string;
  is_active: number;
}

interface VisitLockRow extends RowDataPacket {
  visit_id: number;
  member_id: number;
  check_in: string;
  check_out: string | null;
}

interface CountRow extends RowDataPacket {
  total: number;
}

function mapVisit(row: VisitRow): VisitDto {
  return {
    visitId: row.visit_id,
    memberId: row.member_id,
    memberName: row.member_name,
    studentId: row.student_id,
    department: row.department,
    checkIn: String(row.check_in),
    checkOut: row.check_out ? String(row.check_out) : null,
    durationMinutes: row.duration_minutes !== null ? Number(row.duration_minutes) : null,
  };
}

async function getVisitById(visitId: number, conn?: PoolConnection): Promise<VisitDto> {
  const row = await queryOne<VisitRow>(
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
     WHERE v.visit_id = ?`,
    [visitId],
    conn
  );
  if (!row) {
    throw notFound('Visit record not found', 'VISIT_NOT_FOUND');
  }
  return mapVisit(row);
}

export async function checkInVisit(
  actingUser: SafeUser,
  requestedMemberId?: number
): Promise<VisitDto> {
  let targetMemberId: number;
  if (actingUser.role === 'student') {
    if (requestedMemberId !== undefined && requestedMemberId !== actingUser.userId) {
      throw forbidden('Students can only check in for themselves');
    }
    targetMemberId = actingUser.userId;
  } else {
    if (!requestedMemberId) {
      throw validationError('memberId is required when staff records a visit check-in');
    }
    targetMemberId = requestedMemberId;
  }

  return withTransaction(async (conn) => {
    const member = await queryOne<MemberLockRow>(
      'SELECT user_id, role, is_active FROM users WHERE user_id = ? FOR UPDATE',
      [targetMemberId],
      conn
    );
    if (!member || member.role !== 'student') {
      throw notFound('Student member not found', 'MEMBER_NOT_FOUND');
    }
    if (member.is_active !== 1) {
      throw conflict('Inactive members cannot check in to the library', 'MEMBER_INACTIVE');
    }

    const openVisit = await queryOne<RowDataPacket>(
      'SELECT visit_id FROM visits WHERE member_id = ? AND check_out IS NULL FOR UPDATE',
      [targetMemberId],
      conn
    );
    if (openVisit) {
      throw conflict('Member already has an open library visit', 'VISIT_ALREADY_OPEN');
    }

    const result = await executeStatement(
      'INSERT INTO visits (member_id, check_in, check_out) VALUES (?, NOW(), NULL)',
      [targetMemberId],
      conn
    );

    return getVisitById(result.insertId, conn);
  });
}

export async function checkOutVisit(visitId: number, actingUser: SafeUser): Promise<VisitDto> {
  return withTransaction(async (conn) => {
    const visit = await queryOne<VisitLockRow>(
      'SELECT visit_id, member_id, check_in, check_out FROM visits WHERE visit_id = ? FOR UPDATE',
      [visitId],
      conn
    );
    if (!visit) {
      throw notFound('Visit record not found', 'VISIT_NOT_FOUND');
    }

    if (actingUser.role === 'student' && visit.member_id !== actingUser.userId) {
      throw forbidden('Students can only check out their own visits');
    }

    if (visit.check_out !== null) {
      throw conflict('Visit is already checked out', 'VISIT_ALREADY_CLOSED');
    }

    await executeStatement('UPDATE visits SET check_out = NOW() WHERE visit_id = ?', [visitId], conn);

    return getVisitById(visitId, conn);
  });
}

export async function listVisits(
  query: ListVisitsQuery
): Promise<{ items: VisitDto[]; meta: PaginationMeta }> {
  const conditions: string[] = [];
  const params: QueryParam[] = [];

  if (query.memberId !== undefined) {
    conditions.push('v.member_id = ?');
    params.push(query.memberId);
  }
  if (query.from !== undefined) {
    conditions.push('v.check_in >= CONCAT(?, " 00:00:00")');
    params.push(query.from);
  }
  if (query.to !== undefined) {
    conditions.push('v.check_in < DATE_ADD(CONCAT(?, " 00:00:00"), INTERVAL 1 DAY)');
    params.push(query.to);
  }
  if (query.openOnly === 'true') {
    conditions.push('v.check_out IS NULL');
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRow = await queryOne<CountRow>(
    `SELECT COUNT(*) AS total FROM visits v ${whereSql}`,
    params
  );
  const total = countRow?.total ?? 0;
  const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
  const offset = (query.page - 1) * query.limit;

  const rows = await queryRows<VisitRow>(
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
    items: rows.map(mapVisit),
    meta: { page: query.page, limit: query.limit, total, totalPages },
  };
}

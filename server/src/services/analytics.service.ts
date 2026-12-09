import type { RowDataPacket } from 'mysql2/promise';
import { queryOne, queryRows } from '../db/query';

export interface ResolvedDateRange {
  from: string;
  to: string;
  timezone: 'Asia/Kolkata';
}

export interface DashboardAnalyticsDto {
  range: ResolvedDateRange;
  overview: {
    totalTitles: number;
    totalCopies: number;
    availableCopies: number;
    issuedCopies: number;
    totalMembers: number;
    overdueLoans: number;
    visitsInRange: number;
    activeMembersInRange: number;
    averageBorrowingDays: number;
  };
  borrowingTrend: Array<{
    month: string;
    label: string;
    loanCount: number;
    returnedCount: number;
  }>;
  categoryBreakdown: Array<{
    categoryId: number;
    categoryName: string;
    loanCount: number;
  }>;
  popularBooks: Array<{
    bookId: number;
    title: string;
    loanCount: number;
    uniqueBorrowers: number;
  }>;
  peakHours: Array<{
    hour: number;
    label: string;
    visitCount: number;
  }>;
  memberActivity: Array<{
    status: 'Active' | 'Inactive';
    count: number;
  }>;
  availabilityBreakdown: Array<{
    status: 'available' | 'issued' | 'maintenance' | 'lost';
    count: number;
  }>;
}

interface DefaultRangeRow extends RowDataPacket {
  from_date: string;
  to_date: string;
}

interface TitleCountRow extends RowDataPacket {
  total_titles: number;
}

interface CopyStatusCountRow extends RowDataPacket {
  status: 'available' | 'issued' | 'maintenance' | 'lost';
  copy_count: number;
}

interface MemberCountRow extends RowDataPacket {
  total_members: number;
}

interface OverdueCountRow extends RowDataPacket {
  overdue_loans: number;
}

interface VisitRangeCountRow extends RowDataPacket {
  visits_in_range: number;
}

interface ActiveMembersRangeRow extends RowDataPacket {
  active_members_in_range: number;
}

interface AvgBorrowRow extends RowDataPacket {
  avg_days: number | string;
}

interface TrendRow extends RowDataPacket {
  month_key: string;
  month_label: string;
  loan_count: number;
  returned_count: number;
}

interface CategoryBreakdownRow extends RowDataPacket {
  category_id: number;
  category_name: string;
  loan_count: number;
}

interface PopularBookRow extends RowDataPacket {
  book_id: number;
  title: string;
  loan_count: number;
  unique_borrowers: number;
}

interface PeakHourRow extends RowDataPacket {
  visit_hour: number;
  hour_label: string;
  visit_count: number;
}

export async function resolveLibraryDateRange(
  from?: string,
  to?: string
): Promise<ResolvedDateRange> {
  if (from && to) {
    return { from, to, timezone: 'Asia/Kolkata' };
  }

  // Compute default last 30 days using MySQL CURDATE() in the +05:30 session timezone
  const row = await queryOne<DefaultRangeRow>(
    `SELECT
       CAST(DATE_SUB(CURDATE(), INTERVAL 29 DAY) AS CHAR) AS from_date,
       CAST(CURDATE() AS CHAR) AS to_date`
  );

  if (!row) {
    throw new Error('Failed to resolve default library date range');
  }

  return {
    from: row.from_date,
    to: row.to_date,
    timezone: 'Asia/Kolkata',
  };
}

export async function getDashboardAnalytics(
  fromInput?: string,
  toInput?: string
): Promise<DashboardAnalyticsDto> {
  const range = await resolveLibraryDateRange(fromInput, toInput);

  const [
    titlesRow,
    copyStatusRows,
    membersRow,
    overdueRow,
    visitsRow,
    activeMembersRow,
    avgBorrowRow,
    trendRows,
    categoryRows,
    popularBookRows,
    peakHourRows,
  ] = await Promise.all([
    queryOne<TitleCountRow>(
      'SELECT COUNT(*) AS total_titles FROM v_book_availability WHERE is_archived = 0'
    ),
    queryRows<CopyStatusCountRow>(
      'SELECT status, COUNT(*) AS copy_count FROM book_copies GROUP BY status'
    ),
    queryOne<MemberCountRow>(
      'SELECT COUNT(*) AS total_members FROM v_member_activity WHERE is_active = 1'
    ),
    queryOne<OverdueCountRow>('SELECT COUNT(*) AS overdue_loans FROM v_overdue_loans'),
    queryOne<VisitRangeCountRow>(
      `SELECT COUNT(*) AS visits_in_range
       FROM visits
       WHERE check_in >= CONCAT(?, ' 00:00:00')
         AND check_in < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY)`,
      [range.from, range.to]
    ),
    queryOne<ActiveMembersRangeRow>(
      `SELECT COUNT(*) AS active_members_in_range
       FROM users u
       WHERE u.role = 'student'
         AND u.is_active = 1
         AND (
           EXISTS (
             SELECT 1 FROM loans l
             WHERE l.member_id = u.user_id
               AND l.issue_date BETWEEN ? AND ?
           )
           OR EXISTS (
             SELECT 1 FROM visits v
             WHERE v.member_id = u.user_id
               AND v.check_in >= CONCAT(?, ' 00:00:00')
               AND v.check_in < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY)
           )
         )`,
      [range.from, range.to, range.from, range.to]
    ),
    queryOne<AvgBorrowRow>(
      `SELECT ROUND(COALESCE(AVG(DATEDIFF(DATE(returned_at), issue_date)), 0), 1) AS avg_days
       FROM loans
       WHERE returned_at IS NOT NULL
         AND issue_date BETWEEN ? AND ?`,
      [range.from, range.to]
    ),
    queryRows<TrendRow>(
      `SELECT
         DATE_FORMAT(issue_date, '%Y-%m') AS month_key,
         DATE_FORMAT(issue_date, '%b %Y') AS month_label,
         COUNT(*) AS loan_count,
         SUM(CASE WHEN returned_at IS NOT NULL THEN 1 ELSE 0 END) AS returned_count
       FROM loans
       WHERE issue_date BETWEEN ? AND ?
       GROUP BY DATE_FORMAT(issue_date, '%Y-%m'), DATE_FORMAT(issue_date, '%b %Y')
       ORDER BY month_key ASC`,
      [range.from, range.to]
    ),
    queryRows<CategoryBreakdownRow>(
      `SELECT
         c.category_id,
         c.category_name,
         COUNT(DISTINCT CASE
           WHEN b.is_archived = 0 AND l.issue_date BETWEEN ? AND ? THEN l.loan_id
         END) AS loan_count
       FROM categories c
       LEFT JOIN books b        ON b.category_id = c.category_id
       LEFT JOIN book_copies bc ON bc.book_id = b.book_id
       LEFT JOIN loans l        ON l.copy_id = bc.copy_id
       GROUP BY c.category_id, c.category_name
       ORDER BY loan_count DESC, c.category_name ASC`,
      [range.from, range.to]
    ),
    queryRows<PopularBookRow>(
      `SELECT
         b.book_id,
         b.title,
         COUNT(l.loan_id) AS loan_count,
         COUNT(DISTINCT l.member_id) AS unique_borrowers
       FROM books b
       INNER JOIN book_copies bc ON bc.book_id = b.book_id
       INNER JOIN loans l        ON l.copy_id = bc.copy_id
       WHERE b.is_archived = 0
         AND l.issue_date BETWEEN ? AND ?
       GROUP BY b.book_id, b.title
       ORDER BY loan_count DESC, unique_borrowers DESC, b.title ASC
       LIMIT 10`,
      [range.from, range.to]
    ),
    queryRows<PeakHourRow>(
      `SELECT
         HOUR(check_in) AS visit_hour,
         CONCAT(LPAD(HOUR(check_in), 2, '0'), ':00') AS hour_label,
         COUNT(*) AS visit_count
       FROM visits
       WHERE check_in >= CONCAT(?, ' 00:00:00')
         AND check_in < DATE_ADD(CONCAT(?, ' 00:00:00'), INTERVAL 1 DAY)
       GROUP BY HOUR(check_in), CONCAT(LPAD(HOUR(check_in), 2, '0'), ':00')
       ORDER BY visit_hour ASC`,
      [range.from, range.to]
    ),
  ]);

  const statusMap = new Map<'available' | 'issued' | 'maintenance' | 'lost', number>([
    ['available', 0],
    ['issued', 0],
    ['maintenance', 0],
    ['lost', 0],
  ]);
  for (const row of copyStatusRows) {
    statusMap.set(row.status, Number(row.copy_count));
  }

  const availableCopies = statusMap.get('available') ?? 0;
  const issuedCopies = statusMap.get('issued') ?? 0;
  const maintenanceCopies = statusMap.get('maintenance') ?? 0;
  const lostCopies = statusMap.get('lost') ?? 0;
  const totalCopies = availableCopies + issuedCopies + maintenanceCopies + lostCopies;

  const totalMembers = Number(membersRow?.total_members ?? 0);
  const activeMembersInRange = Number(activeMembersRow?.active_members_in_range ?? 0);
  const inactiveMembersInRange = Math.max(0, totalMembers - activeMembersInRange);

  return {
    range,
    overview: {
      totalTitles: Number(titlesRow?.total_titles ?? 0),
      totalCopies,
      availableCopies,
      issuedCopies,
      totalMembers,
      overdueLoans: Number(overdueRow?.overdue_loans ?? 0),
      visitsInRange: Number(visitsRow?.visits_in_range ?? 0),
      activeMembersInRange,
      averageBorrowingDays: Number(avgBorrowRow?.avg_days ?? 0),
    },
    borrowingTrend: trendRows.map((row) => ({
      month: row.month_key,
      label: row.month_label,
      loanCount: Number(row.loan_count),
      returnedCount: Number(row.returned_count),
    })),
    categoryBreakdown: categoryRows.map((row) => ({
      categoryId: row.category_id,
      categoryName: row.category_name,
      loanCount: Number(row.loan_count),
    })),
    popularBooks: popularBookRows.map((row) => ({
      bookId: row.book_id,
      title: row.title,
      loanCount: Number(row.loan_count),
      uniqueBorrowers: Number(row.unique_borrowers),
    })),
    peakHours: peakHourRows.map((row) => ({
      hour: Number(row.visit_hour),
      label: row.hour_label,
      visitCount: Number(row.visit_count),
    })),
    memberActivity: [
      { status: 'Active', count: activeMembersInRange },
      { status: 'Inactive', count: inactiveMembersInRange },
    ],
    availabilityBreakdown: [
      { status: 'available', count: availableCopies },
      { status: 'issued', count: issuedCopies },
      { status: 'maintenance', count: maintenanceCopies },
      { status: 'lost', count: lostCopies },
    ],
  };
}

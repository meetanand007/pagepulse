import type { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { closePool } from '../src/db/pool';
import { queryOne, queryRows } from '../src/db/query';

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'PagePulse@123';

interface CountRow extends RowDataPacket {
  cnt: number;
}

interface ArchivedBookRow extends RowDataPacket {
  book_id: number;
}

interface CatViewRow extends RowDataPacket {
  category_id: number;
  total_titles: number;
  total_copies: number;
  total_loans: number;
}

interface CopyStatusRow extends RowDataPacket {
  status: 'available' | 'issued' | 'maintenance' | 'lost';
  cnt: number;
}

describe('Analytics & Reports API', () => {
  let librarianToken = '';
  let studentToken = '';

  beforeAll(async () => {
    const [libRes, stuRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({
        email: 'rajesh.lib@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
      request(app).post('/api/v1/auth/login').send({
        email: 'aarav.s@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
    ]);

    expect(libRes.status).toBe(200);
    expect(stuRes.status).toBe(200);
    librarianToken = libRes.body.data.token as string;
    studentToken = stuRes.body.data.token as string;
  });

  afterAll(async () => {
    await closePool();
  });

  it('blocks students (403) and unauthenticated callers (401) from analytics and reports', async () => {
    const endpoints = [
      '/api/v1/analytics/dashboard',
      '/api/v1/reports/loans',
      '/api/v1/reports/overdue',
      '/api/v1/reports/monthly',
      '/api/v1/reports/categories',
      '/api/v1/reports/visits',
      '/api/v1/reports/loans.csv',
    ];

    for (const url of endpoints) {
      const unauth = await request(app).get(url);
      expect(unauth.status).toBe(401);

      const stu = await request(app).get(url).set('Authorization', `Bearer ${studentToken}`);
      expect(stu.status).toBe(403);
    }
  });

  it('validates date-range filters and rejects invalid bounds', async () => {
    const [reversed, halfBound, invalidCal, tooWide] = await Promise.all([
      request(app)
        .get('/api/v1/analytics/dashboard?from=2026-12-10&to=2026-12-01')
        .set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/analytics/dashboard?from=2026-12-01')
        .set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/analytics/dashboard?from=2026-02-30&to=2026-03-01')
        .set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/analytics/dashboard?from=2023-01-01&to=2026-12-01')
        .set('Authorization', `Bearer ${librarianToken}`),
    ]);

    expect(reversed.status).toBe(422);
    expect(halfBound.status).toBe(422);
    expect(invalidCal.status).toBe(422);
    expect(tooWide.status).toBe(422);
  });

  it('returns accurate dashboard analytics matching MySQL views and archived-book rules', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/dashboard?from=2026-06-01&to=2026-12-31')
      .set('Authorization', `Bearer ${librarianToken}`);

    expect(res.status).toBe(200);
    const data = res.body.data;

    expect(data.range).toEqual({
      from: '2026-06-01',
      to: '2026-12-31',
      timezone: 'Asia/Kolkata',
    });

    const [
      titleCountRow,
      copyStatusRows,
      memberCountRow,
      overdueViewCount,
      visitRangeCount,
      activeInRangeRow,
      catRangeLoanCountRow,
      archivedBooks,
    ] = await Promise.all([
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM v_book_availability WHERE is_archived = 0'),
      queryRows<CopyStatusRow>('SELECT status, COUNT(*) AS cnt FROM book_copies GROUP BY status'),
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM v_member_activity WHERE is_active = 1'),
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM v_overdue_loans'),
      queryOne<CountRow>(
        `SELECT COUNT(*) AS cnt FROM visits
         WHERE check_in >= '2026-06-01 00:00:00'
           AND check_in < '2027-01-01 00:00:00'`
      ),
      queryOne<CountRow>(
        `SELECT COUNT(*) AS cnt
         FROM users u
         WHERE u.role = 'student'
           AND u.is_active = 1
           AND (
             EXISTS (
               SELECT 1 FROM loans l
               WHERE l.member_id = u.user_id
                 AND l.issue_date BETWEEN '2026-06-01' AND '2026-12-31'
             )
             OR EXISTS (
               SELECT 1 FROM visits v
               WHERE v.member_id = u.user_id
                 AND v.check_in >= '2026-06-01 00:00:00'
                 AND v.check_in < '2027-01-01 00:00:00'
             )
           )`
      ),
      queryOne<CountRow>(
        `SELECT COUNT(DISTINCT l.loan_id) AS cnt
         FROM books b
         INNER JOIN book_copies bc ON bc.book_id = b.book_id
         INNER JOIN loans l        ON l.copy_id = bc.copy_id
         WHERE b.is_archived = 0
           AND l.issue_date BETWEEN '2026-06-01' AND '2026-12-31'`
      ),
      queryRows<ArchivedBookRow>('SELECT book_id FROM books WHERE is_archived = 1'),
    ]);

    const copyCounts = new Map<string, number>();
    let totalCopies = 0;
    for (const row of copyStatusRows) {
      const count = Number(row.cnt);
      copyCounts.set(row.status, count);
      totalCopies += count;
    }

    const totalMembers = Number(memberCountRow?.cnt ?? 0);
    const activeMembersInRange = Number(activeInRangeRow?.cnt ?? 0);

    expect(data.overview).toMatchObject({
      totalTitles: Number(titleCountRow?.cnt ?? 0),
      totalCopies,
      availableCopies: copyCounts.get('available') ?? 0,
      issuedCopies: copyCounts.get('issued') ?? 0,
      totalMembers,
      overdueLoans: Number(overdueViewCount?.cnt ?? 0),
    });
    expect(data.overview.visitsInRange).toBe(Number(visitRangeCount?.cnt ?? 0));
    expect(data.overview.activeMembersInRange).toBe(activeMembersInRange);
    expect(data.overview.averageBorrowingDays).toBeGreaterThanOrEqual(0);
    expect(data.memberActivity).toEqual([
      { status: 'Active', count: activeMembersInRange },
      { status: 'Inactive', count: Math.max(0, totalMembers - activeMembersInRange) },
    ]);

    // Archived titles must never appear in popularBooks
    const archivedIds = new Set(archivedBooks.map((b) => Number(b.book_id)));
    const archivedPopular = data.popularBooks.find((b: { bookId: number }) =>
      archivedIds.has(b.bookId)
    );
    expect(archivedPopular).toBeUndefined();

    // Category loan totals across active books match database active-book loans in range
    const categoryLoanSum = data.categoryBreakdown.reduce(
      (acc: number, item: { loanCount: number }) => acc + item.loanCount,
      0
    );
    expect(categoryLoanSum).toBe(Number(catRangeLoanCountRow?.cnt ?? 0));

    const breakdownTotal = data.availabilityBreakdown.reduce(
      (acc: number, item: { count: number }) => acc + item.count,
      0
    );
    expect(breakdownTotal).toBe(totalCopies);
  });

  it('returns empty chart arrays and zero range KPIs for an empty date window', async () => {
    const [res, memberCountRow] = await Promise.all([
      request(app)
        .get('/api/v1/analytics/dashboard?from=1995-01-01&to=1995-01-31')
        .set('Authorization', `Bearer ${librarianToken}`),
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM v_member_activity WHERE is_active = 1'),
    ]);

    expect(res.status).toBe(200);
    const data = res.body.data;
    const totalMembers = Number(memberCountRow?.cnt ?? 0);

    expect(data.overview.visitsInRange).toBe(0);
    expect(data.overview.activeMembersInRange).toBe(0);
    expect(data.overview.averageBorrowingDays).toBe(0);
    expect(data.borrowingTrend).toEqual([]);
    expect(data.popularBooks).toEqual([]);
    expect(data.peakHours).toEqual([]);
    expect(data.memberActivity).toEqual([
      { status: 'Active', count: 0 },
      { status: 'Inactive', count: totalMembers },
    ]);
  });

  it('serves overdue, monthly, category, loan, visit reports and CSV export accurately', async () => {
    const [overdueViewCount, dbCategories, dbMonthly, dbVisitCount] = await Promise.all([
      queryOne<CountRow>('SELECT COUNT(*) AS cnt FROM v_overdue_loans'),
      queryRows<CatViewRow>('SELECT * FROM v_category_borrowing'),
      queryRows<RowDataPacket>('SELECT month_key FROM v_monthly_borrowing'),
      queryOne<CountRow>(
        `SELECT COUNT(*) AS cnt FROM visits
         WHERE check_in >= '2026-06-01 00:00:00'
           AND check_in < '2027-01-01 00:00:00'`
      ),
    ]);
    const expectedOverdueCount = Number(overdueViewCount?.cnt ?? 0);

    const [overdueRes, categoriesRes, monthlyRes, loansRes, visitsRes, csvRes] = await Promise.all([
      request(app).get('/api/v1/reports/overdue').set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/reports/categories')
        .set('Authorization', `Bearer ${librarianToken}`),
      request(app).get('/api/v1/reports/monthly').set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/reports/loans?status=overdue&page=1&limit=10')
        .set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/reports/visits?from=2026-06-01&to=2026-12-31&page=1&limit=10')
        .set('Authorization', `Bearer ${librarianToken}`),
      request(app)
        .get('/api/v1/reports/loans.csv?status=overdue')
        .set('Authorization', `Bearer ${librarianToken}`),
    ]);

    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.data.length).toBe(expectedOverdueCount);

    expect(categoriesRes.status).toBe(200);
    const sumTitles = categoriesRes.body.data.reduce(
      (s: number, c: { totalTitles: number }) => s + c.totalTitles,
      0
    );
    const sumCopies = categoriesRes.body.data.reduce(
      (s: number, c: { totalCopies: number }) => s + c.totalCopies,
      0
    );
    const sumLoans = categoriesRes.body.data.reduce(
      (s: number, c: { totalLoans: number }) => s + c.totalLoans,
      0
    );
    const dbSumTitles = dbCategories.reduce((s, c) => s + Number(c.total_titles), 0);
    const dbSumCopies = dbCategories.reduce((s, c) => s + Number(c.total_copies), 0);
    const dbSumLoans = dbCategories.reduce((s, c) => s + Number(c.total_loans), 0);
    expect(categoriesRes.body.data.length).toBe(dbCategories.length);
    expect(sumTitles).toBe(dbSumTitles);
    expect(sumCopies).toBe(dbSumCopies);
    expect(sumLoans).toBe(dbSumLoans);

    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.body.data.length).toBe(dbMonthly.length);

    expect(loansRes.status).toBe(200);
    expect(loansRes.body.meta.total).toBe(expectedOverdueCount);
    expect(loansRes.body.data.length).toBe(Math.min(10, expectedOverdueCount));
    expect(loansRes.body.data.every((r: { status: string }) => r.status === 'overdue')).toBe(true);

    expect(visitsRes.status).toBe(200);
    expect(visitsRes.body.meta.total).toBe(Number(dbVisitCount?.cnt ?? 0));

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.headers['content-disposition']).toContain('loans-report.csv');
    expect(csvRes.text).toContain('Loan ID,Member Name,Student ID');
    const csvLines = csvRes.text.trim().split(/\r?\n/);
    expect(csvLines.length).toBe(Math.min(10000, expectedOverdueCount) + 1);
  });
});

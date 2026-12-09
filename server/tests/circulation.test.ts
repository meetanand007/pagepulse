import type { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { closePool } from '../src/db/pool';
import { executeStatement, queryOne } from '../src/db/query';

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'PagePulse@123';

interface CopyStatusRow extends RowDataPacket {
  status: string;
}

describe('Transactional Loans (Issue, Return, Renew), Concurrency, and Visits', () => {
  let librarianToken = '';
  let aaravToken = '';
  let vikramToken = '';

  let tempStudentId = 0;
  let tempStudentToken = '';
  const createdLoanIds: number[] = [];
  const createdVisitIds: number[] = [];
  const restoredCopyIds = new Set<number>();

  beforeAll(async () => {
    const suffix = Date.now();
    const [libRes, aaravRes, vikramRes, regRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({
        email: 'rajesh.lib@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
      request(app).post('/api/v1/auth/login').send({
        email: 'aarav.s@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
      request(app).post('/api/v1/auth/login').send({
        email: 'vikram.j@pagepulse.edu',
        password: DEMO_PASSWORD,
      }),
      request(app)
        .post('/api/v1/auth/register')
        .send({
          fullName: 'Circulation Test Student',
          email: `circ.student.${suffix}@pagepulse.test`,
          password: 'Password123!',
          studentId: `CRC${String(suffix).slice(-6)}`,
          department: 'Computer Science',
        }),
    ]);

    librarianToken = libRes.body.data.token as string;
    aaravToken = aaravRes.body.data.token as string;
    vikramToken = vikramRes.body.data.token as string;
    tempStudentId = regRes.body.data.user.userId as number;
    tempStudentToken = regRes.body.data.token as string;
  });

  afterAll(async () => {
    for (const loanId of createdLoanIds) {
      await executeStatement('DELETE FROM loans WHERE loan_id = ?', [loanId]);
    }
    for (const copyId of restoredCopyIds) {
      await executeStatement("UPDATE book_copies SET status = 'available' WHERE copy_id = ?", [
        copyId,
      ]);
    }
    for (const visitId of createdVisitIds) {
      await executeStatement('DELETE FROM visits WHERE visit_id = ?', [visitId]);
    }
    if (tempStudentId > 0) {
      await executeStatement('DELETE FROM users WHERE user_id = ?', [tempStudentId]);
    }
    await closePool();
  });

  it('prevents concurrent double-issue of the same copy via SELECT ... FOR UPDATE', async () => {
    // Copy 14 is available in seed data; send two concurrent issue requests for different students
    restoredCopyIds.add(14);

    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: 14, memberId: tempStudentId }),
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: 14, memberId: 8 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winner = resA.status === 201 ? resA : resB;
    const loser = resA.status === 409 ? resA : resB;
    const winnerLoanId = winner.body.data.loan.loanId as number;
    createdLoanIds.push(winnerLoanId);

    expect(loser.body.error.code).toBe('COPY_NOT_AVAILABLE');
    expect(winner.body.data.loan.renewalCount).toBe(0);

    // Return the loan so copy 14 becomes available again
    const returnRes = await request(app)
      .post(`/api/v1/loans/${winnerLoanId}/return`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({});
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data.loan.returnedAt).not.toBeNull();

    const copyAfterReturn = await queryOne<CopyStatusRow>(
      'SELECT status FROM book_copies WHERE copy_id = 14'
    );
    expect(copyAfterReturn?.status).toBe('available');
  });

  it('enforces max 3 active loans per student even under concurrent issue requests', async () => {
    // Aarav (user_id = 4) starts with 2 active loans in seed data.
    // Concurrent requests for copy 18 and copy 19 should allow exactly 1 more (3rd) and reject the 4th.
    restoredCopyIds.add(18);
    restoredCopyIds.add(19);

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: 18, memberId: 4 }),
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: 19, memberId: 4 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const successRes = r1.status === 201 ? r1 : r2;
    const failRes = r1.status === 409 ? r1 : r2;
    const loanId = successRes.body.data.loan.loanId as number;
    createdLoanIds.push(loanId);

    expect(failRes.body.error.code).toBe('LOAN_LIMIT_REACHED');

    // Return the 3rd loan to restore Aarav to 2 active loans
    await request(app)
      .post(`/api/v1/loans/${loanId}/return`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({});
  });

  it('blocks issuing to inactive members, overdue members, and archived book copies', async () => {
    // Inactive student Kabir (user_id = 10)
    const inactiveRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: 1, memberId: 10 });
    expect(inactiveRes.status).toBe(409);
    expect(inactiveRes.body.error.code).toBe('MEMBER_INACTIVE');

    // Student Priya (user_id = 5) has an active overdue loan (loan_id = 18)
    const overdueMemberRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: 1, memberId: 5 });
    expect(overdueMemberRes.status).toBe(409);
    expect(overdueMemberRes.body.error.code).toBe('MEMBER_HAS_OVERDUE_LOANS');

    // Copy 24 belongs to archived book 10
    const archivedCopyRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: 24, memberId: tempStudentId });
    expect(archivedCopyRes.status).toBe(409);
    expect(archivedCopyRes.body.error.code).toBe('BOOK_ARCHIVED');
  });

  it('enforces staff-only renewal, +7 day extensions, max 2 renewals, overdue renewal block, and return workflow', async () => {
    restoredCopyIds.add(22);

    // Issue copy 22 to tempStudentId (14-day period)
    const issueRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: 22, memberId: tempStudentId });
    expect(issueRes.status).toBe(201);
    const loan = issueRes.body.data.loan;
    const loanId = loan.loanId as number;
    createdLoanIds.push(loanId);

    // Verify 14-day initial due date
    const issueDateMs = Date.parse(`${loan.issueDate}T00:00:00Z`);
    const dueDateMs = Date.parse(`${loan.dueDate}T00:00:00Z`);
    expect((dueDateMs - issueDateMs) / (1000 * 60 * 60 * 24)).toBe(14);

    // Student cannot self-renew (403)
    const stuRenew = await request(app)
      .post(`/api/v1/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${tempStudentToken}`);
    expect(stuRenew.status).toBe(403);

    // Renewal #1 (+7 days)
    const renew1 = await request(app)
      .post(`/api/v1/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(renew1.status).toBe(200);
    expect(renew1.body.data.loan.renewalCount).toBe(1);
    const dueAfter1Ms = Date.parse(`${renew1.body.data.loan.dueDate}T00:00:00Z`);
    expect((dueAfter1Ms - dueDateMs) / (1000 * 60 * 60 * 24)).toBe(7);

    // Renewal #2 (+7 days)
    const renew2 = await request(app)
      .post(`/api/v1/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(renew2.status).toBe(200);
    expect(renew2.body.data.loan.renewalCount).toBe(2);

    // Renewal #3 rejected (max 2)
    const renew3 = await request(app)
      .post(`/api/v1/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(renew3.status).toBe(409);
    expect(renew3.body.error.code).toBe('RENEWAL_LIMIT_REACHED');

    // Overdue loan 20 cannot be renewed
    const overdueRenew = await request(app)
      .post('/api/v1/loans/20/renew')
      .set('Authorization', `Bearer ${librarianToken}`);
    expect(overdueRenew.status).toBe(409);
    expect(overdueRenew.body.error.code).toBe('LOAN_OVERDUE');

    // Return loan with maintenance condition, then verify duplicate return fails
    const returnRes = await request(app)
      .post(`/api/v1/loans/${loanId}/return`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ condition: 'maintenance' });
    expect(returnRes.status).toBe(200);

    const copyStatus = await queryOne<CopyStatusRow>(
      'SELECT status FROM book_copies WHERE copy_id = 22'
    );
    expect(copyStatus?.status).toBe('maintenance');

    const dupReturn = await request(app)
      .post(`/api/v1/loans/${loanId}/return`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({});
    expect(dupReturn.status).toBe(409);
    expect(dupReturn.body.error.code).toBe('LOAN_ALREADY_RETURNED');
  });

  it('handles visit check-in, duplicate open visit rejection, student isolation, and check-out', async () => {
    // Vikram (user_id = 8) has no open visit in seed data
    // Student cannot check in someone else
    const spoofVisit = await request(app)
      .post('/api/v1/visits/check-in')
      .set('Authorization', `Bearer ${vikramToken}`)
      .send({ memberId: 4 });
    expect(spoofVisit.status).toBe(403);

    // Self check-in succeeds
    const checkInRes = await request(app)
      .post('/api/v1/visits/check-in')
      .set('Authorization', `Bearer ${vikramToken}`)
      .send({});
    expect(checkInRes.status).toBe(201);
    const visitId = checkInRes.body.data.visit.visitId as number;
    createdVisitIds.push(visitId);
    expect(checkInRes.body.data.visit.memberId).toBe(8);
    expect(checkInRes.body.data.visit.checkOut).toBeNull();

    // Duplicate open visit rejected
    const dupCheckIn = await request(app)
      .post('/api/v1/visits/check-in')
      .set('Authorization', `Bearer ${vikramToken}`)
      .send({});
    expect(dupCheckIn.status).toBe(409);
    expect(dupCheckIn.body.error.code).toBe('VISIT_ALREADY_OPEN');

    // Another student (Aarav) cannot check out Vikram's visit
    const otherCheckOut = await request(app)
      .post(`/api/v1/visits/${visitId}/check-out`)
      .set('Authorization', `Bearer ${aaravToken}`);
    expect(otherCheckOut.status).toBe(403);

    // Vikram checks out own visit
    const checkOutRes = await request(app)
      .post(`/api/v1/visits/${visitId}/check-out`)
      .set('Authorization', `Bearer ${vikramToken}`);
    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.data.visit.checkOut).not.toBeNull();

    // Student /loans/me and /visits/me expose only own records; staff endpoints return 403
    const [myLoans, myVisits, staffLoans, staffMembers] = await Promise.all([
      request(app).get('/api/v1/loans/me').set('Authorization', `Bearer ${aaravToken}`),
      request(app).get('/api/v1/visits/me').set('Authorization', `Bearer ${vikramToken}`),
      request(app).get('/api/v1/loans').set('Authorization', `Bearer ${aaravToken}`),
      request(app).get('/api/v1/members').set('Authorization', `Bearer ${aaravToken}`),
    ]);

    expect(myLoans.status).toBe(200);
    expect(myLoans.body.data.every((l: { memberId: number }) => l.memberId === 4)).toBe(true);
    expect(myVisits.status).toBe(200);
    expect(myVisits.body.data.every((v: { memberId: number }) => v.memberId === 8)).toBe(true);
    expect(staffLoans.status).toBe(403);
    expect(staffMembers.status).toBe(403);
  });
});

import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { env } from '../src/config/env';
import { closePool } from '../src/db/pool';
import { executeStatement, queryOne } from '../src/db/query';

interface CopyStatusRow extends RowDataPacket {
  status: string;
}

interface DatabaseNameRow extends RowDataPacket {
  dbName: string | null;
}

function signTestToken(userId: number, role: 'librarian' | 'student'): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: String(userId), role }, env.JWT_SECRET, options);
}

describe('Transactional Loans (Issue, Return, Renew), Concurrency, and Visits', () => {
  let isolationVerified = false;

  let librarianId = 0;
  let librarianToken = '';

  let studentAId = 0;
  let studentAToken = '';
  let studentBId = 0;
  let studentBToken = '';
  let studentCId = 0;
  let inactiveStudentId = 0;
  let overdueStudentId = 0;

  let categoryId = 0;
  let activeBookId = 0;
  let archivedBookId = 0;

  let raceCopyId = 0;
  let quotaCopy1Id = 0;
  let quotaCopy2Id = 0;
  let quotaCopy3Id = 0;
  let quotaCopy4Id = 0;
  let renewCopyId = 0;
  let overdueCopyId = 0;
  let archivedCopyId = 0;

  let overdueLoanId = 0;

  const createdLoanIds: number[] = [];
  const createdVisitIds: number[] = [];
  const createdCopyIds: number[] = [];
  const createdBookIds: number[] = [];
  const createdUserIds: number[] = [];

  beforeAll(async () => {
    const dbRow = await queryOne<DatabaseNameRow>('SELECT DATABASE() AS dbName');
    const activeDbName = dbRow?.dbName ?? '';

    if (!activeDbName || activeDbName === 'pagepulse' || !/test/i.test(activeDbName)) {
      throw new Error(
        `Refusing to run write-capable circulation tests against non-isolated database "${activeDbName || 'unknown'}". Point tests to a dedicated test database (e.g. pagepulse_test) before executing.`
      );
    }
    isolationVerified = true;

    const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const passwordHash = await bcrypt.hash('TestFixture#2026!', 4);

    // 1. Create isolated users (librarian, 3 clean active students, 1 inactive student, 1 overdue student)
    const libRes = await executeStatement(
      `INSERT INTO users (full_name, email, password_hash, student_id, department, role, is_active)
       VALUES (?, ?, ?, NULL, 'Library Operations', 'librarian', 1)`,
      [`Circ Test Librarian ${suffix}`, `circ.lib.${suffix}@pagepulse.test`, passwordHash]
    );
    librarianId = libRes.insertId;
    createdUserIds.push(librarianId);
    librarianToken = signTestToken(librarianId, 'librarian');

    const insertStudent = async (
      name: string,
      tag: string,
      isActive: 0 | 1 = 1
    ): Promise<number> => {
      const res = await executeStatement(
        `INSERT INTO users (full_name, email, password_hash, student_id, department, role, is_active)
         VALUES (?, ?, ?, ?, 'Computer Science', 'student', ?)`,
        [name, `circ.${tag}.${suffix}@pagepulse.test`, passwordHash, `CT${tag.slice(0, 4).toUpperCase()}${suffix.slice(-6)}`, isActive]
      );
      createdUserIds.push(res.insertId);
      return res.insertId;
    };

    studentAId = await insertStudent('Circ Student A', 'stuA', 1);
    studentAToken = signTestToken(studentAId, 'student');

    studentBId = await insertStudent('Circ Student B', 'stuB', 1);
    studentBToken = signTestToken(studentBId, 'student');

    studentCId = await insertStudent('Circ Student C', 'stuC', 1);
    inactiveStudentId = await insertStudent('Circ Inactive Student', 'inact', 0);
    overdueStudentId = await insertStudent('Circ Overdue Student', 'ovdue', 1);

    // 2. Create isolated category, active book, archived book, and copies
    const catRes = await executeStatement(
      `INSERT INTO categories (category_name, description) VALUES (?, 'Isolated circulation test category')`,
      [`Circ Test Category ${suffix}`]
    );
    categoryId = catRes.insertId;

    const activeBookRes = await executeStatement(
      `INSERT INTO books (isbn, title, publisher, publication_year, category_id, description, is_archived)
       VALUES (?, ?, 'PagePulse Test Press', 2025, ?, 'Active circulation fixture title', 0)`,
      [`999000${suffix.slice(-7)}`, `Circ Active Book ${suffix}`, categoryId]
    );
    activeBookId = activeBookRes.insertId;
    createdBookIds.push(activeBookId);

    const archivedBookRes = await executeStatement(
      `INSERT INTO books (isbn, title, publisher, publication_year, category_id, description, is_archived)
       VALUES (?, ?, 'PagePulse Test Press', 2020, ?, 'Archived circulation fixture title', 1)`,
      [`999001${suffix.slice(-7)}`, `Circ Archived Book ${suffix}`, categoryId]
    );
    archivedBookId = archivedBookRes.insertId;
    createdBookIds.push(archivedBookId);

    const insertCopy = async (
      bookId: number,
      tag: string,
      status: 'available' | 'issued' = 'available'
    ): Promise<number> => {
      const res = await executeStatement(
        `INSERT INTO book_copies (book_id, accession_number, status) VALUES (?, ?, ?)`,
        [bookId, `ACC-CT-${tag}-${suffix.slice(-6)}`, status]
      );
      createdCopyIds.push(res.insertId);
      return res.insertId;
    };

    raceCopyId = await insertCopy(activeBookId, 'RACE', 'available');
    quotaCopy1Id = await insertCopy(activeBookId, 'Q1', 'available');
    quotaCopy2Id = await insertCopy(activeBookId, 'Q2', 'available');
    quotaCopy3Id = await insertCopy(activeBookId, 'Q3', 'available');
    quotaCopy4Id = await insertCopy(activeBookId, 'Q4', 'available');
    renewCopyId = await insertCopy(activeBookId, 'REN', 'available');
    overdueCopyId = await insertCopy(activeBookId, 'OVD', 'issued');
    archivedCopyId = await insertCopy(archivedBookId, 'ARC', 'available');

    // 3. Create isolated active overdue loan fixture bound to overdueStudentId & overdueCopyId
    const overdueLoanRes = await executeStatement(
      `INSERT INTO loans (copy_id, member_id, issued_by, issue_date, due_date, returned_at, renewal_count)
       VALUES (?, ?, ?, DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_SUB(CURDATE(), INTERVAL 6 DAY), NULL, 0)`,
      [overdueCopyId, overdueStudentId, librarianId]
    );
    overdueLoanId = overdueLoanRes.insertId;
    createdLoanIds.push(overdueLoanId);
  });

  afterAll(async () => {
    try {
      if (isolationVerified) {
        if (createdLoanIds.length > 0) {
          const placeholders = createdLoanIds.map(() => '?').join(', ');
          await executeStatement(`DELETE FROM loans WHERE loan_id IN (${placeholders})`, createdLoanIds);
        }
        if (createdVisitIds.length > 0) {
          const placeholders = createdVisitIds.map(() => '?').join(', ');
          await executeStatement(
            `DELETE FROM visits WHERE visit_id IN (${placeholders})`,
            createdVisitIds
          );
        }
        if (createdCopyIds.length > 0) {
          const placeholders = createdCopyIds.map(() => '?').join(', ');
          await executeStatement(
            `DELETE FROM book_copies WHERE copy_id IN (${placeholders})`,
            createdCopyIds
          );
        }
        if (createdBookIds.length > 0) {
          const placeholders = createdBookIds.map(() => '?').join(', ');
          await executeStatement(`DELETE FROM books WHERE book_id IN (${placeholders})`, createdBookIds);
        }
        if (categoryId > 0) {
          await executeStatement('DELETE FROM categories WHERE category_id = ?', [categoryId]);
        }
        if (createdUserIds.length > 0) {
          const placeholders = createdUserIds.map(() => '?').join(', ');
          await executeStatement(`DELETE FROM users WHERE user_id IN (${placeholders})`, createdUserIds);
        }
      }
    } finally {
      await closePool();
    }
  });

  it('prevents concurrent double-issue of the same copy via SELECT ... FOR UPDATE', async () => {
    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: raceCopyId, memberId: studentAId }),
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: raceCopyId, memberId: studentBId }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winner = resA.status === 201 ? resA : resB;
    const loser = resA.status === 409 ? resA : resB;
    const winnerLoanId = winner.body.data.loan.loanId as number;
    createdLoanIds.push(winnerLoanId);

    expect(loser.body.error.code).toBe('COPY_NOT_AVAILABLE');
    expect(winner.body.data.loan.renewalCount).toBe(0);

    const returnRes = await request(app)
      .post(`/api/v1/loans/${winnerLoanId}/return`)
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({});
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.data.loan.returnedAt).not.toBeNull();

    const copyAfterReturn = await queryOne<CopyStatusRow>(
      'SELECT status FROM book_copies WHERE copy_id = ?',
      [raceCopyId]
    );
    expect(copyAfterReturn?.status).toBe('available');
  });

  it('enforces max 3 active loans per student even under concurrent issue requests', async () => {
    // Give clean studentCId 2 active loans first, leaving room for exactly 1 more (max 3)
    const firstIssue = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: quotaCopy1Id, memberId: studentCId });
    expect(firstIssue.status).toBe(201);
    const loan1Id = firstIssue.body.data.loan.loanId as number;
    createdLoanIds.push(loan1Id);

    const secondIssue = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: quotaCopy2Id, memberId: studentCId });
    expect(secondIssue.status).toBe(201);
    const loan2Id = secondIssue.body.data.loan.loanId as number;
    createdLoanIds.push(loan2Id);

    // Concurrent 3rd and 4th issue requests must allow exactly 1 (3rd) and reject the other
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: quotaCopy3Id, memberId: studentCId }),
      request(app)
        .post('/api/v1/loans')
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({ copyId: quotaCopy4Id, memberId: studentCId }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const successRes = r1.status === 201 ? r1 : r2;
    const failRes = r1.status === 409 ? r1 : r2;
    const loan3Id = successRes.body.data.loan.loanId as number;
    createdLoanIds.push(loan3Id);

    expect(failRes.body.error.code).toBe('LOAN_LIMIT_REACHED');

    for (const id of [loan1Id, loan2Id, loan3Id]) {
      const ret = await request(app)
        .post(`/api/v1/loans/${id}/return`)
        .set('Authorization', `Bearer ${librarianToken}`)
        .send({});
      expect(ret.status).toBe(200);
    }
  });

  it('blocks issuing to inactive members, overdue members, and archived book copies', async () => {
    const inactiveRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: renewCopyId, memberId: inactiveStudentId });
    expect(inactiveRes.status).toBe(409);
    expect(inactiveRes.body.error.code).toBe('MEMBER_INACTIVE');

    const overdueMemberRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: renewCopyId, memberId: overdueStudentId });
    expect(overdueMemberRes.status).toBe(409);
    expect(overdueMemberRes.body.error.code).toBe('MEMBER_HAS_OVERDUE_LOANS');

    const archivedCopyRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: archivedCopyId, memberId: studentAId });
    expect(archivedCopyRes.status).toBe(409);
    expect(archivedCopyRes.body.error.code).toBe('BOOK_ARCHIVED');
  });

  it('enforces staff-only renewal, +7 day extensions, max 2 renewals, overdue renewal block, and return workflow', async () => {
    const issueRes = await request(app)
      .post('/api/v1/loans')
      .set('Authorization', `Bearer ${librarianToken}`)
      .send({ copyId: renewCopyId, memberId: studentAId });
    expect(issueRes.status).toBe(201);
    const loan = issueRes.body.data.loan;
    const loanId = loan.loanId as number;
    createdLoanIds.push(loanId);

    const issueDateMs = Date.parse(`${loan.issueDate}T00:00:00Z`);
    const dueDateMs = Date.parse(`${loan.dueDate}T00:00:00Z`);
    expect((dueDateMs - issueDateMs) / (1000 * 60 * 60 * 24)).toBe(14);

    // Student cannot self-renew (403)
    const stuRenew = await request(app)
      .post(`/api/v1/loans/${loanId}/renew`)
      .set('Authorization', `Bearer ${studentAToken}`);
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

    // Overdue loan cannot be renewed
    const overdueRenew = await request(app)
      .post(`/api/v1/loans/${overdueLoanId}/renew`)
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
      'SELECT status FROM book_copies WHERE copy_id = ?',
      [renewCopyId]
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
    // Student B cannot check in someone else
    const spoofVisit = await request(app)
      .post('/api/v1/visits/check-in')
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({ memberId: studentAId });
    expect(spoofVisit.status).toBe(403);

    // Self check-in succeeds for Student B
    const checkInRes = await request(app)
      .post('/api/v1/visits/check-in')
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({});
    expect(checkInRes.status).toBe(201);
    const visitId = checkInRes.body.data.visit.visitId as number;
    createdVisitIds.push(visitId);
    expect(checkInRes.body.data.visit.memberId).toBe(studentBId);
    expect(checkInRes.body.data.visit.checkOut).toBeNull();

    // Duplicate open visit rejected
    const dupCheckIn = await request(app)
      .post('/api/v1/visits/check-in')
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({});
    expect(dupCheckIn.status).toBe(409);
    expect(dupCheckIn.body.error.code).toBe('VISIT_ALREADY_OPEN');

    // Student A cannot check out Student B's visit
    const otherCheckOut = await request(app)
      .post(`/api/v1/visits/${visitId}/check-out`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(otherCheckOut.status).toBe(403);

    // Student B checks out own visit
    const checkOutRes = await request(app)
      .post(`/api/v1/visits/${visitId}/check-out`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.data.visit.checkOut).not.toBeNull();

    // Student /loans/me and /visits/me expose only own records; staff endpoints return 403
    const [myLoans, myVisits, staffLoans, staffMembers] = await Promise.all([
      request(app).get('/api/v1/loans/me').set('Authorization', `Bearer ${studentAToken}`),
      request(app).get('/api/v1/visits/me').set('Authorization', `Bearer ${studentBToken}`),
      request(app).get('/api/v1/loans').set('Authorization', `Bearer ${studentAToken}`),
      request(app).get('/api/v1/members').set('Authorization', `Bearer ${studentAToken}`),
    ]);

    expect(myLoans.status).toBe(200);
    expect(myLoans.body.data.every((l: { memberId: number }) => l.memberId === studentAId)).toBe(
      true
    );
    expect(myVisits.status).toBe(200);
    expect(myVisits.body.data.every((v: { memberId: number }) => v.memberId === studentBId)).toBe(
      true
    );
    expect(staffLoans.status).toBe(403);
    expect(staffMembers.status).toBe(403);
  });
});

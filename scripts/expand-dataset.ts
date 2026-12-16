import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import {
  APPROVED_TARGETS,
  buildExpansionPlan,
  EXPANSION_LOCK_NAME,
  type CopyStatus,
  type ExistingAuthor,
  type ExistingBook,
  type ExistingCategory,
  type ExistingCopy,
  type ExistingLoan,
  type ExistingUser,
  type ExistingVisit,
  type ExpansionPlan,
  type LiveDatabaseSnapshot,
  type TableCounts,
  type UserRole,
} from './expand-planner';

interface QueryFieldPacket {
  name: string;
}

interface ExecResultHeader {
  insertId: number;
  affectedRows: number;
}

interface MysqlConnectionLike {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<[T, QueryFieldPacket[]]>;
  execute<T = unknown>(sql: string, params?: unknown[]): Promise<[T, QueryFieldPacket[]]>;
  beginTransaction(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  end(): Promise<void>;
}

interface MysqlPromiseModule {
  createConnection(config: Record<string, unknown>): Promise<MysqlConnectionLike>;
}

interface BcryptLike {
  hash(s: string, salt: number | string): Promise<string>;
}

interface DotenvLike {
  config(options?: { path?: string }): { error?: Error };
}

interface CliOptions {
  mode: 'dry-run' | 'apply';
  backupFile: string | null;
}

function parseCliArgs(argv: string[]): CliOptions {
  const hasDryRun = argv.includes('--dry-run');
  const hasApply = argv.includes('--apply');
  if (hasDryRun && hasApply) {
    throw new Error('Cannot specify both --dry-run and --apply.');
  }

  let backupFile: string | null = null;
  for (const arg of argv) {
    if (arg.startsWith('--backup-file=')) {
      backupFile = arg.slice('--backup-file='.length).trim() || null;
    }
  }

  return {
    mode: hasApply ? 'apply' : 'dry-run',
    backupFile,
  };
}

function resolveRefId(
  ref: { existingId: number } | { tempKey: string },
  tempMap: Map<string, number>,
  entityLabel: string
): number {
  if ('existingId' in ref) return ref.existingId;
  const resolved = tempMap.get(ref.tempKey);
  if (resolved === undefined) {
    throw new Error(`Unresolved ${entityLabel} reference: ${ref.tempKey}`);
  }
  return resolved;
}

function loadServerDependencies(): {
  mysql: MysqlPromiseModule;
  bcrypt: BcryptLike;
  dotenv: DotenvLike;
  serverEnvPath: string;
} {
  const repoRoot = path.resolve(__dirname, '..');
  const serverDir = path.join(repoRoot, 'server');
  const serverNodeModules = path.join(serverDir, 'node_modules');
  const serverEnvPath = path.join(serverDir, '.env');

  if (!fs.existsSync(serverNodeModules)) {
    throw new Error(
      'server/node_modules is not installed. Run "npm ci" inside server/ when authorized before running this script.'
    );
  }
  if (!fs.existsSync(serverEnvPath)) {
    throw new Error(
      'server/.env is missing. Copy server/.env.example to server/.env and configure local DB credentials first.'
    );
  }

  const serverRequire = createRequire(path.join(serverDir, 'package.json'));
  const mysql = serverRequire('mysql2/promise') as MysqlPromiseModule;
  const bcrypt = serverRequire('bcryptjs') as BcryptLike;
  const dotenv = serverRequire('dotenv') as DotenvLike;
  return { mysql, bcrypt, dotenv, serverEnvPath };
}

const REQUIRED_BACKUP_TABLES = [
  'users',
  'categories',
  'authors',
  'books',
  'book_authors',
  'book_copies',
  'loans',
  'visits',
] as const;

const REQUIRED_BACKUP_VIEWS = [
  'v_book_availability',
  'v_active_loans',
  'v_overdue_loans',
  'v_monthly_borrowing',
  'v_popular_books',
  'v_category_borrowing',
  'v_peak_visiting_hours',
  'v_member_activity',
] as const;

function validateApplyGates(options: CliOptions, needsNewStudents: boolean): string | null {
  if (!options.backupFile) {
    throw new Error(
      '--apply requires --backup-file=<path> pointing to a non-empty pre-expansion mysqldump file.'
    );
  }
  const resolvedBackup = path.resolve(process.cwd(), options.backupFile);
  if (!fs.existsSync(resolvedBackup)) {
    throw new Error(`Verified backup file missing: ${options.backupFile}`);
  }
  const backupStats = fs.statSync(resolvedBackup);
  if (backupStats.size === 0) {
    throw new Error(`Verified backup file is empty: ${options.backupFile}`);
  }

  const backupSql = fs.readFileSync(resolvedBackup, 'utf8');
  const missingTables = REQUIRED_BACKUP_TABLES.filter(
    (tbl) => !new RegExp(`CREATE TABLE\\s+\`?${tbl}\`?\\b`, 'i').test(backupSql)
  );
  const missingViews = REQUIRED_BACKUP_VIEWS.filter(
    (view) => !new RegExp(`VIEW\\s+\`?${view}\`?\\b`, 'i').test(backupSql)
  );
  if (missingTables.length > 0 || missingViews.length > 0) {
    throw new Error(
      `Backup validation failed for ${options.backupFile} (${backupStats.size} bytes): missing tables [${missingTables.join(', ')}] / views [${missingViews.join(', ')}].`
    );
  }
  console.log(
    `Verified backup schema coverage: 8/8 tables & 8/8 views present (${backupStats.size} bytes).`
  );

  if (!needsNewStudents) return null;

  const demoPwd = process.env.DEMO_USER_PASSWORD;
  if (!demoPwd || demoPwd.length < 8) {
    throw new Error(
      'DEMO_USER_PASSWORD (>= 8 characters) must be set in the local process environment for synthetic student accounts. No default fallback is permitted.'
    );
  }
  return demoPwd;
}

async function acquireAdvisoryLock(conn: MysqlConnectionLike): Promise<void> {
  const [rows] = await conn.query<Array<{ acquired: number | null }>>(
    'SELECT GET_LOCK(?, 5) AS acquired',
    [EXPANSION_LOCK_NAME]
  );
  if (Number(rows[0]?.acquired ?? 0) !== 1) {
    throw new Error(
      `Could not acquire MySQL advisory lock "${EXPANSION_LOCK_NAME}". Another expansion process may be running.`
    );
  }
}

async function releaseAdvisoryLock(conn: MysqlConnectionLike): Promise<void> {
  await conn
    .query('SELECT RELEASE_LOCK(?)', [EXPANSION_LOCK_NAME])
    .catch(() => undefined);
}

/**
 * Correction E: Read-only pre-insertion integrity checks on existing live data.
 * Never repairs existing records; aborts immediately with diagnostic summary if any check fails.
 */
async function runPreInsertionIntegrityGate(conn: MysqlConnectionLike): Promise<void> {
  const [tzRows] = await conn.query<Array<{ tz: string }>>(
    'SELECT @@session.time_zone AS tz'
  );
  if (tzRows[0]?.tz !== '+05:30') {
    throw new Error(`Session timezone verification failed: expected +05:30, got ${tzRows[0]?.tz}`);
  }

  const [staffRows] = await conn.query<Array<{ cnt: number }>>(
    `SELECT COUNT(*) AS cnt
     FROM users
     WHERE role IN ('admin', 'librarian') AND is_active = 1`
  );
  if (Number(staffRows[0]?.cnt ?? 0) < 1) {
    throw new Error('Pre-insertion integrity failure: at least 1 active admin or librarian is required.');
  }

  const [parityRows] = await conn.query<Array<{ copy_id: number }>>(
    `SELECT bc.copy_id
     FROM book_copies bc
     LEFT JOIN loans l ON l.copy_id = bc.copy_id AND l.returned_at IS NULL
     WHERE (bc.status = 'issued' AND l.loan_id IS NULL)
        OR (bc.status <> 'issued' AND l.loan_id IS NOT NULL)`
  );
  if (parityRows.length > 0) {
    throw new Error(
      `Pre-insertion integrity failure: found ${parityRows.length} copy/active-loan status mismatch(es). Aborting without modifying existing data.`
    );
  }

  const [quotaRows] = await conn.query<Array<{ member_id: number; active_loans: number }>>(
    `SELECT member_id, COUNT(*) AS active_loans
     FROM loans
     WHERE returned_at IS NULL
     GROUP BY member_id
     HAVING COUNT(*) > 3`
  );
  if (quotaRows.length > 0) {
    throw new Error(
      `Pre-insertion integrity failure: ${quotaRows.length} student account(s) already exceed the 3-active-loan limit.`
    );
  }

  const [loanDateRows] = await conn.query<Array<{ cnt: number }>>(
    `SELECT COUNT(*) AS cnt
     FROM loans
     WHERE due_date < issue_date
        OR renewal_count > 2
        OR (returned_at IS NOT NULL AND returned_at < CAST(issue_date AS DATETIME))
        OR (returned_at IS NOT NULL AND returned_at > CURRENT_TIMESTAMP)`
  );
  if (Number(loanDateRows[0]?.cnt ?? 0) > 0) {
    throw new Error(
      `Pre-insertion integrity failure: found ${loanDateRows[0]?.cnt} existing loan(s) with invalid dates, renewals, or future return timestamps.`
    );
  }

  const [loanRoleRows] = await conn.query<Array<{ cnt: number }>>(
    `SELECT COUNT(*) AS cnt
     FROM loans l
     INNER JOIN users m ON m.user_id = l.member_id
     INNER JOIN users s ON s.user_id = l.issued_by
     WHERE m.role <> 'student' OR s.role NOT IN ('admin', 'librarian')`
  );
  if (Number(loanRoleRows[0]?.cnt ?? 0) > 0) {
    throw new Error(
      `Pre-insertion integrity failure: found ${loanRoleRows[0]?.cnt} loan(s) referencing invalid member or issuer roles.`
    );
  }

  const [visitSanityRows] = await conn.query<Array<{ cnt: number }>>(
    `SELECT COUNT(*) AS cnt
     FROM visits v
     INNER JOIN users u ON u.user_id = v.member_id
     WHERE u.role <> 'student'
        OR (v.check_out IS NOT NULL AND v.check_out < v.check_in)`
  );
  if (Number(visitSanityRows[0]?.cnt ?? 0) > 0) {
    throw new Error(
      `Pre-insertion integrity failure: found ${visitSanityRows[0]?.cnt} visit record(s) with invalid member roles or check_out < check_in.`
    );
  }
}

async function fetchTableCounts(conn: MysqlConnectionLike): Promise<TableCounts> {
  const [rows] = await conn.query<Array<{ table_name: string; row_count: number }>>(`
    SELECT 'users'        AS table_name, COUNT(*) AS row_count FROM users
    UNION ALL SELECT 'categories',   COUNT(*) FROM categories
    UNION ALL SELECT 'authors',      COUNT(*) FROM authors
    UNION ALL SELECT 'books',        COUNT(*) FROM books
    UNION ALL SELECT 'book_authors', COUNT(*) FROM book_authors
    UNION ALL SELECT 'book_copies',  COUNT(*) FROM book_copies
    UNION ALL SELECT 'loans',        COUNT(*) FROM loans
    UNION ALL SELECT 'visits',       COUNT(*) FROM visits
  `);
  const map = new Map(rows.map((r) => [r.table_name, Number(r.row_count)]));
  return {
    users: map.get('users') ?? 0,
    categories: map.get('categories') ?? 0,
    authors: map.get('authors') ?? 0,
    books: map.get('books') ?? 0,
    bookAuthors: map.get('book_authors') ?? 0,
    bookCopies: map.get('book_copies') ?? 0,
    loans: map.get('loans') ?? 0,
    visits: map.get('visits') ?? 0,
  };
}

/** Read-only snapshot query loader (Correction B: strictly SELECT statements, never PII in logs). */
async function readLiveSnapshot(conn: MysqlConnectionLike): Promise<LiveDatabaseSnapshot> {
  const [clockRows] = await conn.query<Array<{ todayYmd: string; nowTimestamp: string }>>(
    `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS todayYmd,
            DATE_FORMAT(CURRENT_TIMESTAMP, '%Y-%m-%d %H:%i:%s') AS nowTimestamp`
  );
  const clock = clockRows[0];
  if (!clock) {
    throw new Error('Failed to read MySQL session date/timestamp.');
  }

  const counts = await fetchTableCounts(conn);

  const [categories] = await conn.query<
    Array<{ category_id: number; category_name: string }>
  >('SELECT category_id, category_name FROM categories ORDER BY category_id ASC');

  const [authors] = await conn.query<
    Array<{ author_id: number; author_name: string }>
  >('SELECT author_id, author_name FROM authors ORDER BY author_id ASC');

  const [books] = await conn.query<
    Array<{ book_id: number; isbn: string; category_id: number; is_archived: number }>
  >('SELECT book_id, isbn, category_id, is_archived FROM books ORDER BY book_id ASC');

  const [bookAuthors] = await conn.query<
    Array<{ book_id: number; author_id: number }>
  >('SELECT book_id, author_id FROM book_authors');

  const [copies] = await conn.query<
    Array<{ copy_id: number; book_id: number; accession_number: string; status: CopyStatus }>
  >('SELECT copy_id, book_id, accession_number, status FROM book_copies ORDER BY copy_id ASC');

  const [users] = await conn.query<
    Array<{
      user_id: number;
      email: string;
      student_id: string | null;
      role: UserRole;
      is_active: number;
    }>
  >('SELECT user_id, email, student_id, role, is_active FROM users ORDER BY user_id ASC');

  const [loans] = await conn.query<
    Array<{
      loan_id: number;
      copy_id: number;
      member_id: number;
      issued_by: number;
      issue_date: string;
      due_date: string;
      returned_at: string | null;
      renewal_count: number;
    }>
  >(
    `SELECT loan_id, copy_id, member_id, issued_by,
            DATE_FORMAT(issue_date, '%Y-%m-%d') AS issue_date,
            DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date,
            DATE_FORMAT(returned_at, '%Y-%m-%d %H:%i:%s') AS returned_at,
            renewal_count
     FROM loans
     ORDER BY loan_id ASC`
  );

  const [visits] = await conn.query<
    Array<{
      visit_id: number;
      member_id: number;
      check_in: string;
      check_out: string | null;
    }>
  >(
    `SELECT visit_id, member_id,
            DATE_FORMAT(check_in, '%Y-%m-%d %H:%i:%s') AS check_in,
            DATE_FORMAT(check_out, '%Y-%m-%d %H:%i:%s') AS check_out
     FROM visits
     ORDER BY visit_id ASC`
  );

  return {
    todayYmd: clock.todayYmd,
    nowTimestamp: clock.nowTimestamp,
    counts,
    categories: categories.map<ExistingCategory>((c) => ({
      categoryId: Number(c.category_id),
      categoryName: c.category_name,
    })),
    authors: authors.map<ExistingAuthor>((a) => ({
      authorId: Number(a.author_id),
      authorName: a.author_name,
    })),
    books: books.map<ExistingBook>((b) => ({
      bookId: Number(b.book_id),
      isbn: b.isbn,
      categoryId: Number(b.category_id),
      isArchived: Number(b.is_archived),
    })),
    bookAuthorPairs: bookAuthors.map((ba) => ({
      bookId: Number(ba.book_id),
      authorId: Number(ba.author_id),
    })),
    copies: copies.map<ExistingCopy>((c) => ({
      copyId: Number(c.copy_id),
      bookId: Number(c.book_id),
      accessionNumber: c.accession_number,
      status: c.status,
    })),
    users: users.map<ExistingUser>((u) => ({
      userId: Number(u.user_id),
      email: u.email,
      studentId: u.student_id,
      role: u.role,
      isActive: Number(u.is_active),
    })),
    loans: loans.map<ExistingLoan>((l) => ({
      loanId: Number(l.loan_id),
      copyId: Number(l.copy_id),
      memberId: Number(l.member_id),
      issuedBy: Number(l.issued_by),
      issueDate: l.issue_date,
      dueDate: l.due_date,
      returnedAt: l.returned_at,
      renewalCount: Number(l.renewal_count),
    })),
    visits: visits.map<ExistingVisit>((v) => ({
      visitId: Number(v.visit_id),
      memberId: Number(v.member_id),
      checkIn: v.check_in,
      checkOut: v.check_out,
    })),
  };
}

/** Pre-commit verification assertions executed inside the active write transaction prior to COMMIT. */
async function verifyInTransactionAssertions(conn: MysqlConnectionLike): Promise<void> {
  await runPreInsertionIntegrityGate(conn);

  const [openDiffRows] = await conn.query<Array<{ cnt: number }>>(
    `SELECT COUNT(*) AS cnt
     FROM book_copies bc
     LEFT JOIN loans l ON l.copy_id = bc.copy_id AND l.returned_at IS NULL
     WHERE bc.status = 'issued' AND l.loan_id IS NULL`
  );
  if (Number(openDiffRows[0]?.cnt ?? 0) !== 0) {
    throw new Error('Pre-commit assertion failed: issued copies do not reconcile 1:1 with active loans.');
  }
}

async function applyPlanTransactionally(
  conn: MysqlConnectionLike,
  plan: ExpansionPlan,
  studentPasswordHash: string | null
): Promise<void> {
  const categoryIds = new Map<string, number>();
  const authorIds = new Map<string, number>();
  const bookIds = new Map<string, number>();
  const userIds = new Map<string, number>();
  const copyIds = new Map<string, number>();

  await conn.beginTransaction();
  try {
    // 1. Categories
    for (const cat of plan.categories) {
      const [res] = await conn.execute<ExecResultHeader>(
        'INSERT INTO categories (category_name, description) VALUES (?, ?)',
        [cat.categoryName, cat.description]
      );
      categoryIds.set(cat.tempKey, res.insertId);
    }

    // 2. Authors
    for (const author of plan.authors) {
      const [res] = await conn.execute<ExecResultHeader>(
        'INSERT INTO authors (author_name) VALUES (?)',
        [author.authorName]
      );
      authorIds.set(author.tempKey, res.insertId);
    }

    // 3. Books (synthetic demo records)
    for (const book of plan.books) {
      const catId = resolveRefId(book.categoryRef, categoryIds, 'category');
      const [res] = await conn.execute<ExecResultHeader>(
        `INSERT INTO books (isbn, title, publisher, publication_year, category_id, description, is_archived)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          book.isbn,
          book.title,
          book.publisher,
          book.publicationYear,
          catId,
          book.description,
          book.isArchived,
        ]
      );
      bookIds.set(book.tempKey, res.insertId);
    }

    // 4. Book-Authors (batch insert in chunks)
    const baChunkSize = 200;
    for (let i = 0; i < plan.bookAuthors.length; i += baChunkSize) {
      const slice = plan.bookAuthors.slice(i, i + baChunkSize);
      const placeholders = slice.map(() => '(?, ?)').join(', ');
      const values: unknown[] = [];
      for (const pair of slice) {
        values.push(
          resolveRefId(pair.bookRef, bookIds, 'book'),
          resolveRefId(pair.authorRef, authorIds, 'author')
        );
      }
      await conn.execute(
        `INSERT INTO book_authors (book_id, author_id) VALUES ${placeholders}`,
        values
      );
    }

    // 5. Users (students only; existing admins, librarians, students untouched)
    if (plan.users.length > 0) {
      if (!studentPasswordHash) {
        throw new Error('Missing synthetic student password hash prior to user insertion.');
      }
      for (const u of plan.users) {
        const [res] = await conn.execute<ExecResultHeader>(
          `INSERT INTO users (full_name, email, password_hash, student_id, department, role, is_active)
           VALUES (?, ?, ?, ?, ?, 'student', ?)`,
          [u.fullName, u.email, studentPasswordHash, u.studentId, u.department, u.isActive]
        );
        userIds.set(u.tempKey, res.insertId);
      }
    }

    // 6. Book Copies
    for (const copy of plan.copies) {
      const bookId = resolveRefId(copy.bookRef, bookIds, 'book');
      const [res] = await conn.execute<ExecResultHeader>(
        `INSERT INTO book_copies (book_id, accession_number, status)
         VALUES (?, ?, ?)`,
        [bookId, copy.accessionNumber, copy.status]
      );
      copyIds.set(copy.tempKey, res.insertId);
    }

    // 7. Loans (batched cleanly)
    const loanChunkSize = 100;
    for (let i = 0; i < plan.loans.length; i += loanChunkSize) {
      const slice = plan.loans.slice(i, i + loanChunkSize);
      const placeholders = slice.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ');
      const values: unknown[] = [];
      for (const l of slice) {
        values.push(
          resolveRefId(l.copyRef, copyIds, 'copy'),
          resolveRefId(l.memberRef, userIds, 'member'),
          l.issuedBy,
          l.issueDate,
          l.dueDate,
          l.returnedAt,
          l.renewalCount
        );
      }
      await conn.execute(
        `INSERT INTO loans (copy_id, member_id, issued_by, issue_date, due_date, returned_at, renewal_count)
         VALUES ${placeholders}`,
        values
      );
    }

    // 8. Visits (completed historical only)
    const visitChunkSize = 150;
    for (let i = 0; i < plan.visits.length; i += visitChunkSize) {
      const slice = plan.visits.slice(i, i + visitChunkSize);
      const placeholders = slice.map(() => '(?, ?, ?)').join(', ');
      const values: unknown[] = [];
      for (const v of slice) {
        values.push(resolveRefId(v.memberRef, userIds, 'member'), v.checkIn, v.checkOut);
      }
      await conn.execute(
        `INSERT INTO visits (member_id, check_in, check_out) VALUES ${placeholders}`,
        values
      );
    }

    // Final invariant verification inside the transaction before commit
    await verifyInTransactionAssertions(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  }
}

async function verifyReportingViews(conn: MysqlConnectionLike): Promise<void> {
  const views = [
    'v_book_availability',
    'v_active_loans',
    'v_overdue_loans',
    'v_monthly_borrowing',
    'v_popular_books',
    'v_category_borrowing',
    'v_peak_visiting_hours',
    'v_member_activity',
  ];
  for (const view of views) {
    await conn.query(`SELECT COUNT(*) AS cnt FROM ${view}`);
  }
}

function printPlanReport(mode: 'dry-run' | 'apply', plan: ExpansionPlan, afterCounts?: TableCounts): void {
  const rows: Array<[string, number, number, number, number]> = [
    ['categories', plan.snapshotCounts.categories, plan.categories.length, plan.projectedCounts.categories, APPROVED_TARGETS.categories],
    ['authors', plan.snapshotCounts.authors, plan.authors.length, plan.projectedCounts.authors, APPROVED_TARGETS.authors],
    ['books (synthetic)', plan.snapshotCounts.books, plan.books.length, plan.projectedCounts.books, APPROVED_TARGETS.books],
    ['book_authors', plan.snapshotCounts.bookAuthors, plan.bookAuthors.length, plan.projectedCounts.bookAuthors, plan.projectedCounts.bookAuthors],
    ['book_copies', plan.snapshotCounts.bookCopies, plan.copies.length, plan.projectedCounts.bookCopies, APPROVED_TARGETS.bookCopiesTotal],
    ['users (students added)', plan.snapshotCounts.users, plan.users.length, plan.projectedCounts.users, APPROVED_TARGETS.users],
    ['loans', plan.snapshotCounts.loans, plan.loans.length, plan.projectedCounts.loans, APPROVED_TARGETS.loansTotal],
    ['visits (completed only)', plan.snapshotCounts.visits, plan.visits.length, plan.projectedCounts.visits, APPROVED_TARGETS.visitsTotal],
  ];

  console.log(`\n=== PagePulse Dataset Expansion Report (${mode.toUpperCase()}) ===`);
  console.table(
    rows.map(([table, before, delta, projected, target]) => ({
      table,
      before,
      plannedDelta: delta,
      expectedAfter: projected,
      approvedTarget: target,
    }))
  );

  console.log('Copy Status Breakdown (Before -> Expected After):');
  console.table([
    {
      status: 'available',
      before: plan.summary.existingCopiesByStatus.available,
      expectedAfter: plan.summary.projectedCopiesByStatus.available,
      target: APPROVED_TARGETS.bookCopiesAvailable,
    },
    {
      status: 'issued',
      before: plan.summary.existingCopiesByStatus.issued,
      expectedAfter: plan.summary.projectedCopiesByStatus.issued,
      target: APPROVED_TARGETS.bookCopiesIssued,
    },
    {
      status: 'maintenance',
      before: plan.summary.existingCopiesByStatus.maintenance,
      expectedAfter: plan.summary.projectedCopiesByStatus.maintenance,
      target: APPROVED_TARGETS.bookCopiesMaintenance,
    },
    {
      status: 'lost',
      before: plan.summary.existingCopiesByStatus.lost,
      expectedAfter: plan.summary.projectedCopiesByStatus.lost,
      target: APPROVED_TARGETS.bookCopiesLost,
    },
  ]);

  console.log('Loan Status Breakdown (Before -> Expected After):');
  console.table([
    {
      status: 'returned',
      before: plan.summary.existingLoansByStatus.returned,
      expectedAfter: plan.summary.projectedLoansByStatus.returned,
      target: APPROVED_TARGETS.loansReturned,
    },
    {
      status: 'active_ontime',
      before: plan.summary.existingLoansByStatus.activeOnTime,
      expectedAfter: plan.summary.projectedLoansByStatus.activeOnTime,
      target: APPROVED_TARGETS.loansActiveOnTime,
    },
    {
      status: 'active_overdue',
      before: plan.summary.existingLoansByStatus.activeOverdue,
      expectedAfter: plan.summary.projectedLoansByStatus.activeOverdue,
      target: APPROVED_TARGETS.loansActiveOverdue,
    },
  ]);

  console.log(
    `Open visits preserved untouched: ${plan.summary.existingOpenVisits} (0 open visits generated).`
  );

  if (plan.deviations.length > 0) {
    console.warn('\nDeviations / Adjustments (existing records preserved unchanged):');
    for (const msg of plan.deviations) {
      console.warn(`- ${msg}`);
    }
  }

  if (afterCounts) {
    console.log('\nVerified Live Post-Commit Counts:');
    console.table(afterCounts);
  }
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  const { mysql, bcrypt, dotenv, serverEnvPath } = loadServerDependencies();

  const envRes = dotenv.config({ path: serverEnvPath });
  if (envRes.error) {
    throw new Error(`Unable to load server/.env: ${envRes.error.message}`);
  }

  const dbHost = process.env.DB_HOST || '127.0.0.1';
  const dbPort = Number(process.env.DB_PORT || '3306');
  const dbName = process.env.DB_NAME || 'pagepulse';
  const dbUser = process.env.DB_USER || '';
  const dbPassword = process.env.DB_PASSWORD || '';
  const dbSsl = process.env.DB_SSL || 'preferred';

  if (!dbUser || !dbPassword) {
    throw new Error('DB_USER and DB_PASSWORD must be configured inside server/.env.');
  }

  const conn = await mysql.createConnection({
    host: dbHost,
    port: dbPort,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    ...(dbSsl === 'disabled' ? {} : { ssl: { rejectUnauthorized: dbSsl === 'required' } }),
    timezone: '+05:30',
    dateStrings: true,
  });

  let lockHeld = false;
  try {
    await conn.query("SET time_zone = '+05:30'");
    await acquireAdvisoryLock(conn);
    lockHeld = true;

    // Step 1: Read-only pre-insertion integrity checks (Correction E)
    await runPreInsertionIntegrityGate(conn);

    // Step 2: Read-only snapshot + in-memory planning (Correction B)
    const snapshot = await readLiveSnapshot(conn);
    const plan = buildExpansionPlan(snapshot);

    if (options.mode === 'dry-run') {
      printPlanReport('dry-run', plan);
      console.log('\nDry-run complete (read-only: zero writes, zero rollbacks executed).');
      return;
    }

    // Step 3: Validate apply gates BEFORE hashing or opening transaction
    const demoPassword = validateApplyGates(options, plan.users.length > 0);
    const passwordHash = demoPassword ? await bcrypt.hash(demoPassword, 10) : null;

    await applyPlanTransactionally(conn, plan, passwordHash);

    const afterCounts = await fetchTableCounts(conn);
    await runPreInsertionIntegrityGate(conn);
    await verifyReportingViews(conn);

    printPlanReport('apply', plan, afterCounts);
    console.log('\nApply complete: transaction committed and post-apply integrity checks passed.');
  } finally {
    if (lockHeld) {
      await releaseAdvisoryLock(conn);
    }
    await conn.end().catch(() => undefined);
  }
}

main().catch((err) => {
  console.error(
    'Dataset expansion aborted:',
    err instanceof Error ? err.message : 'Unknown error'
  );
  process.exitCode = 1;
});

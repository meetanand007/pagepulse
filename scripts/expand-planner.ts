/**
 * Pure deterministic planning & simulation engine for PagePulse dataset expansion.
 * Contains zero I/O, zero SQL writes, and zero hardcoded credentials.
 */

export const APPROVED_TARGETS = {
  categories: 12,
  authors: 50,
  books: 150,
  bookCopiesTotal: 350,
  bookCopiesAvailable: 263,
  bookCopiesIssued: 56,
  bookCopiesMaintenance: 21,
  bookCopiesLost: 10,
  users: 100,
  loansTotal: 800,
  loansReturned: 744,
  loansActiveOnTime: 40,
  loansActiveOverdue: 16,
  loansActiveTotal: 56,
  visitsTotal: 1500,
} as const;

export const EXPANSION_PRNG_SEED = 20261215;
export const EXPANSION_LOCK_NAME = 'pagepulse_dataset_expansion';
export const ROLLING_WINDOW_DAYS = 180;

export type CopyStatus = 'available' | 'issued' | 'maintenance' | 'lost';
export type UserRole = 'admin' | 'librarian' | 'student';

export interface ExistingCategory {
  categoryId: number;
  categoryName: string;
}

export interface ExistingAuthor {
  authorId: number;
  authorName: string;
}

export interface ExistingBook {
  bookId: number;
  isbn: string;
  categoryId: number;
  isArchived: number;
}

export interface ExistingCopy {
  copyId: number;
  bookId: number;
  accessionNumber: string;
  status: CopyStatus;
}

export interface ExistingUser {
  userId: number;
  email: string;
  studentId: string | null;
  role: UserRole;
  isActive: number;
}

export interface ExistingLoan {
  loanId: number;
  copyId: number;
  memberId: number;
  issuedBy: number;
  issueDate: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: number;
}

export interface ExistingVisit {
  visitId: number;
  memberId: number;
  checkIn: string;
  checkOut: string | null;
}

export interface TableCounts {
  users: number;
  categories: number;
  authors: number;
  books: number;
  bookAuthors: number;
  bookCopies: number;
  loans: number;
  visits: number;
}

export interface LiveDatabaseSnapshot {
  todayYmd: string; // YYYY-MM-DD in Asia/Kolkata (+05:30)
  nowTimestamp: string; // YYYY-MM-DD HH:MM:SS in Asia/Kolkata (+05:30)
  counts: TableCounts;
  categories: ExistingCategory[];
  authors: ExistingAuthor[];
  books: ExistingBook[];
  bookAuthorPairs: Array<{ bookId: number; authorId: number }>;
  copies: ExistingCopy[];
  users: ExistingUser[];
  loans: ExistingLoan[];
  visits: ExistingVisit[];
}

export interface PlannedCategory {
  tempKey: string;
  categoryName: string;
  description: string;
}

export interface PlannedAuthor {
  tempKey: string;
  authorName: string;
}

export interface PlannedBook {
  tempKey: string;
  isbn: string;
  title: string;
  publisher: string;
  publicationYear: number;
  categoryRef: { existingId: number } | { tempKey: string };
  description: string;
  isArchived: 0 | 1;
}

export interface PlannedBookAuthor {
  bookRef: { existingId: number } | { tempKey: string };
  authorRef: { existingId: number } | { tempKey: string };
}

export interface PlannedUser {
  tempKey: string;
  fullName: string;
  email: string;
  studentId: string;
  department: string;
  role: 'student';
  isActive: 0 | 1;
}

export interface PlannedCopy {
  tempKey: string;
  bookRef: { existingId: number } | { tempKey: string };
  accessionNumber: string;
  status: CopyStatus;
}

export interface PlannedLoan {
  copyRef: { existingId: number } | { tempKey: string };
  memberRef: { existingId: number } | { tempKey: string };
  issuedBy: number;
  issueDate: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: 0 | 1 | 2;
  kind: 'returned' | 'active_ontime' | 'active_overdue';
}

export interface PlannedVisit {
  memberRef: { existingId: number } | { tempKey: string };
  checkIn: string;
  checkOut: string;
}

export interface ExpansionPlan {
  snapshotCounts: TableCounts;
  projectedCounts: TableCounts;
  deviations: string[];
  categories: PlannedCategory[];
  authors: PlannedAuthor[];
  books: PlannedBook[];
  bookAuthors: PlannedBookAuthor[];
  users: PlannedUser[];
  copies: PlannedCopy[];
  loans: PlannedLoan[];
  visits: PlannedVisit[];
  summary: {
    existingCopiesByStatus: Record<CopyStatus, number>;
    projectedCopiesByStatus: Record<CopyStatus, number>;
    existingLoansByStatus: { returned: number; activeOnTime: number; activeOverdue: number };
    projectedLoansByStatus: { returned: number; activeOnTime: number; activeOverdue: number };
    existingOpenVisits: number;
    existingStudents: number;
    projectedStudents: number;
  };
}

/** Deterministic Mulberry32 PRNG */
export function createPrng(seed = EXPANSION_PRNG_SEED): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function addDaysYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function addMinutesTimestamp(ts: string, minutes: number): string {
  const [datePart, timePart] = ts.split(' ');
  const [y, m, d] = (datePart ?? '2026-01-01').split('-').map(Number);
  const [hh, mm, ss] = (timePart ?? '00:00:00').split(':').map(Number);
  const ms = Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, ss ?? 0);
  const next = new Date(ms + minutes * 60_000);
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())} ${pad2(
    next.getUTCHours()
  )}:${pad2(next.getUTCMinutes())}:${pad2(next.getUTCSeconds())}`;
}

function toEpochSeconds(ts: string): number {
  const [datePart, timePart] = ts.split(' ');
  const [y, m, d] = (datePart ?? '2026-01-01').split('-').map(Number);
  const [hh, mm, ss] = (timePart ?? '00:00:00').split(':').map(Number);
  return Math.floor(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, ss ?? 0) / 1000);
}

function minTimestamp(a: string, b: string): string {
  return a <= b ? a : b;
}

const SYNTHETIC_CATEGORIES: Array<{ name: string; description: string }> = [
  { name: 'Computer Science', description: 'Algorithms, programming, software engineering, and computer networks' },
  { name: 'Database Systems', description: 'Relational databases, SQL, distributed data systems, and internals' },
  { name: 'Mathematics', description: 'Linear algebra, discrete mathematics, probability, and calculus' },
  { name: 'Electronics', description: 'Analog/digital circuits, signals, and communication engineering' },
  { name: 'Productivity & Study', description: 'Academic focus, research habits, and technical writing' },
  { name: 'Software Engineering', description: 'Design patterns, architecture, and legacy computing' },
  { name: 'Artificial Intelligence & ML', description: 'Machine learning, statistical inference, and neural architectures' },
  { name: 'Operating Systems & Architecture', description: 'Concurrency, kernels, memory hierarchies, and processor design' },
  { name: 'Cybersecurity & Networks', description: 'Applied cryptography, network defense, and systems security' },
  { name: 'Physics & Applied Sciences', description: 'Classical mechanics, electromagnetism, optics, and thermodynamics' },
  { name: 'Economics & Management', description: 'Microeconomics, operations research, and engineering management' },
  { name: 'Literature & Academic Writing', description: 'Technical communication, research prose, and world essays' },
  { name: 'Data Engineering & Analytics', description: 'Data pipelines, warehousing, and analytical modeling' },
  { name: 'Civil & Structural Engineering', description: 'Structural mechanics, geotechnics, and urban infrastructure' },
];

const SYNTHETIC_AUTHORS: string[] = [
  'Abraham Silberschatz', 'Henry F. Korth', 'S. Sudarshan', 'Thomas H. Cormen',
  'Charles E. Leiserson', 'Robert C. Martin', 'Martin Kleppmann', 'Gilbert Strang',
  'Behrouz A. Forouzan', 'Simon Haykin', 'Cal Newport', 'Raghu Ramakrishnan',
  'Andrew S. Tanenbaum', 'Randal E. Bryant', 'David R. O\'Hallaron', 'Remzi Arpaci-Dusseau',
  'Andrea Arpaci-Dusseau', 'Ronald L. Rivest', 'Clifford Stein', 'Donald E. Knuth',
  'Eric Evans', 'Martin Fowler', 'Michael Sipser', 'Stuart Russell',
  'Peter Norvig', 'Christopher M. Bishop', 'Ian Goodfellow', 'Yoshua Bengio',
  'Sheldon Ross', 'Steven Strogatz', 'Alan V. Oppenheim', 'David J. Griffiths',
  'Richard P. Feynman', 'Sanjay Ghemawat', 'Jon Kleinberg', 'Eva Tardos',
  'Gene Kim', 'Will Larson', 'Titus Winters', 'Don Norman',
  'Edward Tufte', 'William Zinsser', 'Hal Varian', 'N. Gregory Mankiw',
  'R. C. Hibbeler', 'B. S. Grewal', 'N. P. Bali', 'E. Balagurusamy',
  'K. V. Rao', 'Nandini Sen', 'Arjun Bhattacharya', 'Deepa Subramanian',
  'Siddharth Menon', 'Anirudh Deshpande', 'Kavya Krishnan', 'Pranav Kulkarni',
];

const BOOK_TOPIC_PREFIXES = [
  'Foundations of', 'Principles of', 'Applied', 'Modern', 'Practical',
  'Introduction to', 'Quantitative', 'Structured', 'Advanced', 'Handbook of',
  'Elements of', 'Computational', 'Systems Analysis for', 'Design Patterns in',
  'Experimental Methods in',
];

const BOOK_SUBJECT_NOUNS: Record<string, string[]> = {
  'Computer Science': ['Algorithms', 'Compiler Construction', 'Graph Computation', 'Discrete Logic', 'Functional Programming', 'Automata Theory'],
  'Database Systems': ['Query Optimization', 'Transaction Processing', 'Relational Storage', 'Distributed Ledgers', 'Columnar Indexing', 'Schema Engineering'],
  Mathematics: ['Linear Spaces', 'Stochastic Processes', 'Multivariable Calculus', 'Combinatorial Analysis', 'Numerical Methods', 'Abstract Algebra'],
  Electronics: ['Digital Signal Processing', 'CMOS Circuitry', 'Embedded Microcontrollers', 'RF Communications', 'VLSI Testing', 'Control Theory'],
  'Productivity & Study': ['Deep Technical Work', 'Academic Research Habits', 'Focused Problem Solving', 'Thesis Organization', 'Scientific Reading'],
  'Software Engineering': ['Clean Architecture', 'Testing & Verification', 'Modular APIs', 'Domain Modeling', 'Continuous Delivery'],
  'Artificial Intelligence & ML': ['Statistical Learning', 'Neural Representation', 'Probabilistic Inference', 'Reinforcement Control', 'Computer Vision'],
  'Operating Systems & Architecture': ['Kernel Scheduling', 'Virtual Memory', 'Parallel Processors', 'File System Internals', 'RISC-V Architecture'],
  'Cybersecurity & Networks': ['Applied Cryptography', 'Protocol Analysis', 'Zero-Trust Systems', 'Transport Security', 'Packet Forensics'],
  'Physics & Applied Sciences': ['Quantum Mechanics', 'Statistical Thermodynamics', 'Wave Optics', 'Electromagnetic Fields', 'Solid State Physics'],
  'Economics & Management': ['Operations Research', 'Decision Analytics', 'Technology Economics', 'Supply Chain Models', 'Project Governance'],
  'Literature & Academic Writing': ['Technical Prose', 'Critical Essays', 'Scientific Style', 'Modern Rhetoric', 'Editorial Craft'],
};

const SYNTHETIC_PUBLISHERS = [
  'Northbridge Academic Press',
  'Meridian Technical Publications',
  'Vanguard University Press',
  'Surya Engineering Books',
  'Lattice Scientific Press',
  'Crownfield Scholarly Press',
];

const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Data Science',
  'Electronics',
  'Mathematics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Applied Physics',
];

const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Akash', 'Ananya', 'Arjun', 'Bhavna', 'Chirag', 'Deepika',
  'Dev', 'Divya', 'Esha', 'Farhan', 'Gaurav', 'Harsha', 'Ishaan', 'Jahnvi',
  'Kabir', 'Karan', 'Kavya', 'Lakshmi', 'Manav', 'Meera', 'Nikhil', 'Nisha',
  'Omkar', 'Pallavi', 'Pranav', 'Pooja', 'Rahul', 'Rhea', 'Rohan', 'Roshni',
  'Sahil', 'Sana', 'Sanjay', 'Shreya', 'Siddharth', 'Sneha', 'Tanvi', 'Tarun',
  'Uday', 'Vaishali', 'Varun', 'Vidya', 'Vikram', 'Yash', 'Zoya',
];

const LAST_NAMES = [
  'Agarwal', 'Banerjee', 'Bhatt', 'Chatterjee', 'Chauhan', 'Deshmukh', 'Deshpande',
  'Gandhi', 'Gupta', 'Iyer', 'Jain', 'Joshi', 'Kapoor', 'Khan', 'Kulkarni',
  'Malhotra', 'Mehta', 'Menon', 'Mishra', 'Nair', 'Patel', 'Pillai',
  'Rao', 'Reddy', 'Saxena', 'Sen', 'Sharma', 'Shetty', 'Singh', 'Subramanian',
  'Tiwari', 'Verma',
];

function computeIsbn13CheckDigit(twelveDigits: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(twelveDigits[i] ?? '0');
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return String(check);
}

function makeSyntheticIsbn(seq: number): string {
  // Explicitly reserved synthetic prefix 979-0000-XXXXX-C (not publisher-assigned)
  const mid = String(seq).padStart(5, '0');
  const twelve = `9790000${mid}`;
  const check = computeIsbn13CheckDigit(twelve);
  return `979-0000-${mid}-${check}`;
}

function weightedHourPick(rng: () => number): number {
  // Realistic campus reading-room curve 08:00..20:00 with morning (10-12) and afternoon (14-17) peaks
  const buckets = [
    { hour: 8, weight: 4 },
    { hour: 9, weight: 7 },
    { hour: 10, weight: 12 },
    { hour: 11, weight: 15 },
    { hour: 12, weight: 11 },
    { hour: 13, weight: 7 },
    { hour: 14, weight: 12 },
    { hour: 15, weight: 13 },
    { hour: 16, weight: 10 },
    { hour: 17, weight: 5 },
    { hour: 18, weight: 2 },
    { hour: 19, weight: 1 },
    { hour: 20, weight: 1 },
  ];
  const totalWeight = buckets.reduce((s, b) => s + b.weight, 0);
  let pick = rng() * totalWeight;
  for (const b of buckets) {
    pick -= b.weight;
    if (pick <= 0) return b.hour;
  }
  return 11;
}

export function buildExpansionPlan(snapshot: LiveDatabaseSnapshot): ExpansionPlan {
  const rng = createPrng(EXPANSION_PRNG_SEED);
  const deviations: string[] = [];

  // 1. Existing counts & status breakdowns
  const existingCopiesByStatus: Record<CopyStatus, number> = {
    available: 0,
    issued: 0,
    maintenance: 0,
    lost: 0,
  };
  for (const c of snapshot.copies) {
    existingCopiesByStatus[c.status]++;
  }

  let existingReturnedLoans = 0;
  let existingActiveOnTime = 0;
  let existingActiveOverdue = 0;
  const activeLoansByMember = new Map<number, number>();
  const activeCopyIds = new Set<number>();

  for (const l of snapshot.loans) {
    if (l.returnedAt !== null) {
      existingReturnedLoans++;
    } else {
      activeCopyIds.add(l.copyId);
      activeLoansByMember.set(l.memberId, (activeLoansByMember.get(l.memberId) ?? 0) + 1);
      if (l.dueDate < snapshot.todayYmd) {
        existingActiveOverdue++;
      } else {
        existingActiveOnTime++;
      }
    }
  }

  const existingOpenVisits = snapshot.visits.filter((v) => v.checkOut === null).length;
  if (existingOpenVisits > 15) {
    deviations.push(
      `Existing open visits (${existingOpenVisits}) preserved untouched (exceeds nominal demo threshold of 15; zero open visits generated).`
    );
  }

  // 2. Categories (target total = 12)
  const categories: PlannedCategory[] = [];
  const existingCatNames = new Set(
    snapshot.categories.map((c) => c.categoryName.trim().toLowerCase())
  );
  const allCategoryRefs: Array<{
    ref: { existingId: number } | { tempKey: string };
    name: string;
  }> = snapshot.categories.map((c) => ({
    ref: { existingId: c.categoryId },
    name: c.categoryName,
  }));

  const neededCategories = Math.max(0, APPROVED_TARGETS.categories - snapshot.counts.categories);
  if (snapshot.counts.categories > APPROVED_TARGETS.categories) {
    deviations.push(
      `Existing categories (${snapshot.counts.categories}) exceed target ${APPROVED_TARGETS.categories}; existing rows preserved.`
    );
  }

  let catCounter = 1;
  for (const cand of SYNTHETIC_CATEGORIES) {
    if (categories.length >= neededCategories) break;
    const norm = cand.name.trim().toLowerCase();
    if (existingCatNames.has(norm)) continue;
    existingCatNames.add(norm);
    const tempKey = `cat-${catCounter++}`;
    categories.push({
      tempKey,
      categoryName: cand.name,
      description: cand.description,
    });
    allCategoryRefs.push({ ref: { tempKey }, name: cand.name });
  }

  // 3. Authors (target total = 50, case-insensitive name lookup since schema index is non-unique)
  const authors: PlannedAuthor[] = [];
  const existingAuthorNames = new Set(
    snapshot.authors.map((a) => a.authorName.trim().toLowerCase())
  );
  const allAuthorRefs: Array<{ existingId: number } | { tempKey: string }> =
    snapshot.authors.map((a) => ({ existingId: a.authorId }));

  const neededAuthors = Math.max(0, APPROVED_TARGETS.authors - snapshot.counts.authors);
  if (snapshot.counts.authors > APPROVED_TARGETS.authors) {
    deviations.push(
      `Existing authors (${snapshot.counts.authors}) exceed target ${APPROVED_TARGETS.authors}; existing rows preserved.`
    );
  }

  let authIdx = 1;
  for (const name of SYNTHETIC_AUTHORS) {
    if (authors.length >= neededAuthors) break;
    const norm = name.trim().toLowerCase();
    if (existingAuthorNames.has(norm)) continue;
    existingAuthorNames.add(norm);
    const tempKey = `author-${authIdx++}`;
    authors.push({ tempKey, authorName: name });
    allAuthorRefs.push({ tempKey });
  }

  // Fallback synthetic author names if pool exhausted
  let fallbackAuthSeq = 1;
  while (authors.length < neededAuthors) {
    const candidate = `Synthetic Scholar ${String(fallbackAuthSeq++).padStart(3, '0')}`;
    const norm = candidate.toLowerCase();
    if (existingAuthorNames.has(norm)) continue;
    existingAuthorNames.add(norm);
    const tempKey = `author-${authIdx++}`;
    authors.push({ tempKey, authorName: candidate });
    allAuthorRefs.push({ tempKey });
  }

  // 4. Books (target total = 150) & Book-Authors
  const books: PlannedBook[] = [];
  const bookAuthors: PlannedBookAuthor[] = [];
  const existingIsbns = new Set(snapshot.books.map((b) => b.isbn.trim().toUpperCase()));
  const activeBookRefs: Array<{ existingId: number } | { tempKey: string }> = snapshot.books
    .filter((b) => b.isArchived === 0)
    .map((b) => ({ existingId: b.bookId }));
  const archivedBookRefs: Array<{ existingId: number } | { tempKey: string }> = snapshot.books
    .filter((b) => b.isArchived === 1)
    .map((b) => ({ existingId: b.bookId }));

  const neededBooks = Math.max(0, APPROVED_TARGETS.books - snapshot.counts.books);
  if (snapshot.counts.books > APPROVED_TARGETS.books) {
    deviations.push(
      `Existing books (${snapshot.counts.books}) exceed target ${APPROVED_TARGETS.books}; existing rows preserved.`
    );
  }

  const targetTotalArchivedBooks = Math.max(archivedBookRefs.length, Math.round(APPROVED_TARGETS.books * 0.05));
  const neededArchivedBooks = Math.min(
    neededBooks,
    Math.max(0, targetTotalArchivedBooks - archivedBookRefs.length)
  );

  let isbnSeq = 10001;
  for (let i = 0; i < neededBooks; i++) {
    let isbn = makeSyntheticIsbn(isbnSeq++);
    while (existingIsbns.has(isbn.toUpperCase())) {
      isbn = makeSyntheticIsbn(isbnSeq++);
    }
    existingIsbns.add(isbn.toUpperCase());

    const catEntry = allCategoryRefs[i % allCategoryRefs.length]!;
    const nouns = BOOK_SUBJECT_NOUNS[catEntry.name] ?? ['Technical Systems', 'Quantitative Methods', 'Foundational Theory'];
    const prefix = BOOK_TOPIC_PREFIXES[i % BOOK_TOPIC_PREFIXES.length]!;
    const noun = nouns[Math.floor(i / Math.max(1, allCategoryRefs.length)) % nouns.length]!;
    const editionNum = Math.floor(i / (BOOK_TOPIC_PREFIXES.length * nouns.length)) + 1;
    const suffix = editionNum > 1 ? ` (Series ${editionNum})` : ` — Vol. ${(i % 9) + 1}`;

    const tempKey = `book-${i + 1}`;
    const isArchived: 0 | 1 = i >= neededBooks - neededArchivedBooks ? 1 : 0;

    books.push({
      tempKey,
      isbn,
      title: `${prefix} ${noun}${suffix} #${i + 1}`,
      publisher: SYNTHETIC_PUBLISHERS[i % SYNTHETIC_PUBLISHERS.length]!,
      publicationYear: randInt(rng, 1995, 2025),
      categoryRef: catEntry.ref,
      description: `Synthetic demo library catalogue record #${i + 1} covering ${catEntry.name}.`,
      isArchived,
    });

    if (isArchived === 0) {
      activeBookRefs.push({ tempKey });
    } else {
      archivedBookRefs.push({ tempKey });
    }

    // 1 author (~70%), 2 authors (~25%), 3 authors (~5%)
    const roll = rng();
    const authorCount = roll < 0.7 ? 1 : roll < 0.95 ? 2 : 3;
    const chosenIndices = new Set<number>();
    while (chosenIndices.size < Math.min(authorCount, allAuthorRefs.length)) {
      chosenIndices.add(randInt(rng, 0, allAuthorRefs.length - 1));
    }
    for (const aIdx of chosenIndices) {
      bookAuthors.push({
        bookRef: { tempKey },
        authorRef: allAuthorRefs[aIdx]!,
      });
    }
  }

  // 5. Users (target total = 100, ALL newly generated users are students)
  const users: PlannedUser[] = [];
  const existingEmails = new Set(snapshot.users.map((u) => u.email.trim().toLowerCase()));
  const existingStudentIds = new Set(
    snapshot.users.map((u) => (u.studentId ?? '').trim().toUpperCase()).filter(Boolean)
  );
  const existingStudents = snapshot.users.filter((u) => u.role === 'student');
  const staffIssuerIds = snapshot.users
    .filter((u) => (u.role === 'admin' || u.role === 'librarian') && u.isActive === 1)
    .map((u) => u.userId);

  const activeStudentRefs: Array<{ existingId: number } | { tempKey: string }> = existingStudents
    .filter((u) => u.isActive === 1)
    .map((u) => ({ existingId: u.userId }));
  const allStudentRefs: Array<{ existingId: number } | { tempKey: string }> = existingStudents.map(
    (u) => ({ existingId: u.userId })
  );

  const neededUsers = Math.max(0, APPROVED_TARGETS.users - snapshot.counts.users);
  if (snapshot.counts.users > APPROVED_TARGETS.users) {
    deviations.push(
      `Existing users (${snapshot.counts.users}) exceed target ${APPROVED_TARGETS.users}; existing accounts preserved.`
    );
  }

  const targetInactiveStudents = Math.max(
    existingStudents.filter((u) => u.isActive === 0).length,
    Math.round(APPROVED_TARGETS.users * 0.06)
  );
  const neededInactiveStudents = Math.min(
    neededUsers,
    Math.max(0, targetInactiveStudents - existingStudents.filter((u) => u.isActive === 0).length)
  );

  let stuSeq = 1;
  for (let i = 0; i < neededUsers; i++) {
    let studentId = `EXP2026${String(stuSeq).padStart(3, '0')}`;
    let email = `student.exp${String(stuSeq).padStart(4, '0')}@exp.pagepulse.edu`;
    while (existingStudentIds.has(studentId) || existingEmails.has(email)) {
      stuSeq++;
      studentId = `EXP2026${String(stuSeq).padStart(3, '0')}`;
      email = `student.exp${String(stuSeq).padStart(4, '0')}@exp.pagepulse.edu`;
    }
    stuSeq++;
    existingStudentIds.add(studentId);
    existingEmails.add(email);

    const first = FIRST_NAMES[i % FIRST_NAMES.length]!;
    const last = LAST_NAMES[(i * 7 + Math.floor(i / FIRST_NAMES.length)) % LAST_NAMES.length]!;
    const isActive: 0 | 1 = i >= neededUsers - neededInactiveStudents ? 0 : 1;
    const tempKey = `student-${i + 1}`;

    users.push({
      tempKey,
      fullName: `${first} ${last}`,
      email,
      studentId,
      department: DEPARTMENTS[i % DEPARTMENTS.length]!,
      role: 'student',
      isActive,
    });

    allStudentRefs.push({ tempKey });
    if (isActive === 1) {
      activeStudentRefs.push({ tempKey });
    }
  }

  // 6. Book Copies (target total = 350: 263 available, 56 issued, 21 maintenance, 10 lost)
  const existingIssuedCount = existingCopiesByStatus.issued;
  const existingOnTime = existingActiveOnTime;
  const existingOverdue = existingActiveOverdue;
  const existingActiveTotal = existingOnTime + existingOverdue;

  const remainingTotalCopiesBudget = Math.max(
    0,
    APPROVED_TARGETS.bookCopiesTotal - snapshot.counts.bookCopies
  );
  if (snapshot.counts.bookCopies > APPROVED_TARGETS.bookCopiesTotal) {
    deviations.push(
      `Existing book_copies (${snapshot.counts.bookCopies}) exceed target ${APPROVED_TARGETS.bookCopiesTotal}; existing rows preserved.`
    );
  }

  // Respect existing status counts without mutating pre-existing copies (Correction G)
  let deltaAvailable = Math.max(0, APPROVED_TARGETS.bookCopiesAvailable - existingCopiesByStatus.available);
  let deltaIssued = Math.max(0, APPROVED_TARGETS.bookCopiesIssued - existingIssuedCount);
  let deltaMaintenance = Math.max(0, APPROVED_TARGETS.bookCopiesMaintenance - existingCopiesByStatus.maintenance);
  let deltaLost = Math.max(0, APPROVED_TARGETS.bookCopiesLost - existingCopiesByStatus.lost);

  // Also ensure total loans budget (800) & student 3-loan capacity can support new active loans
  const remainingTotalLoansBudget = Math.max(0, APPROVED_TARGETS.loansTotal - snapshot.counts.loans);
  const totalStudentActiveCapacity = activeStudentRefs.reduce((cap, ref) => {
    const used = 'existingId' in ref ? (activeLoansByMember.get(ref.existingId) ?? 0) : 0;
    return cap + Math.max(0, 3 - used);
  }, 0);

  const desiredNewOnTime = Math.max(0, APPROVED_TARGETS.loansActiveOnTime - existingOnTime);
  const desiredNewOverdue = Math.max(0, APPROVED_TARGETS.loansActiveOverdue - existingOverdue);
  const desiredNewActiveLoans = Math.max(
    0,
    Math.min(
      APPROVED_TARGETS.loansActiveTotal - existingActiveTotal,
      desiredNewOnTime + desiredNewOverdue
    )
  );

  // Strict 1:1 parity: new issued copies must equal new active loans (assuming zero unissued existing 'issued' copies, enforced by pre-flight gate)
  const maxFeasibleNewIssued = Math.min(
    deltaIssued,
    desiredNewActiveLoans,
    remainingTotalCopiesBudget,
    remainingTotalLoansBudget,
    totalStudentActiveCapacity,
    activeBookRefs.length === 0 ? 0 : Number.MAX_SAFE_INTEGER
  );

  if (maxFeasibleNewIssued < deltaIssued) {
    deviations.push(
      `Planned new issued copies/active loans capped at ${maxFeasibleNewIssued} (nominal delta ${deltaIssued}) due to remaining budget or student 3-loan cap.`
    );
  }
  deltaIssued = maxFeasibleNewIssued;

  // Adjust non-issued copy buckets to fit remainingTotalCopiesBudget cleanly without altering existing records
  let nonIssuedRemaining = Math.max(0, remainingTotalCopiesBudget - deltaIssued);
  const cappedAvailable = Math.min(deltaAvailable, nonIssuedRemaining);
  nonIssuedRemaining -= cappedAvailable;
  const cappedMaintenance = Math.min(deltaMaintenance, nonIssuedRemaining);
  nonIssuedRemaining -= cappedMaintenance;
  const cappedLost = Math.min(deltaLost, nonIssuedRemaining);
  nonIssuedRemaining -= cappedLost;

  if (
    cappedAvailable !== deltaAvailable ||
    cappedMaintenance !== deltaMaintenance ||
    cappedLost !== deltaLost
  ) {
    deviations.push(
      `Copy status deltas adjusted to preserve existing rows within 350 total budget: +${cappedAvailable} available, +${deltaIssued} issued, +${cappedMaintenance} maintenance, +${cappedLost} lost.`
    );
  }
  deltaAvailable = cappedAvailable;
  deltaMaintenance = cappedMaintenance;
  deltaLost = cappedLost;

  const copies: PlannedCopy[] = [];
  const existingAccessions = new Set(
    snapshot.copies.map((c) => c.accessionNumber.trim().toUpperCase())
  );
  let accSeq = 1;
  const nextAccession = () => {
    let acc = `ACC-EXP-${String(accSeq).padStart(4, '0')}`;
    while (existingAccessions.has(acc)) {
      accSeq++;
      acc = `ACC-EXP-${String(accSeq).padStart(4, '0')}`;
    }
    accSeq++;
    existingAccessions.add(acc);
    return acc;
  };

  // Track which active books already have at least 1 copy so every active book gets >= 1 copy
  const copyCountByBookKey = new Map<string, number>();
  const refKey = (r: { existingId: number } | { tempKey: string }) =>
    'existingId' in r ? `e:${r.existingId}` : `t:${r.tempKey}`;
  for (const c of snapshot.copies) {
    const k = `e:${c.bookId}`;
    copyCountByBookKey.set(k, (copyCountByBookKey.get(k) ?? 0) + 1);
  }

  const pickActiveBookRef = (index: number): { existingId: number } | { tempKey: string } => {
    const candidateWithoutCopy = activeBookRefs.find(
      (b) => (copyCountByBookKey.get(refKey(b)) ?? 0) === 0
    );
    const chosen =
      candidateWithoutCopy ??
      activeBookRefs[index % activeBookRefs.length] ??
      archivedBookRefs[0]!;
    const k = refKey(chosen);
    copyCountByBookKey.set(k, (copyCountByBookKey.get(k) ?? 0) + 1);
    return chosen;
  };

  const plannedIssuedCopyRefs: Array<{ tempKey: string; bookKey: string }> = [];
  const allCopyRefsForHistory: Array<{
    ref: { existingId: number } | { tempKey: string };
    activeIssueDate: string | null;
  }> = snapshot.copies.map((c) => {
    const active = snapshot.loans.find((l) => l.copyId === c.copyId && l.returnedAt === null);
    return {
      ref: { existingId: c.copyId },
      activeIssueDate: active ? active.issueDate : null,
    };
  });

  // Allocate available copies first so active titles get inventory coverage
  for (let i = 0; i < deltaAvailable; i++) {
    const tempKey = `copy-${copies.length + 1}`;
    const bookRef = pickActiveBookRef(i);
    copies.push({
      tempKey,
      bookRef,
      accessionNumber: nextAccession(),
      status: 'available',
    });
    allCopyRefsForHistory.push({ ref: { tempKey }, activeIssueDate: null });
  }

  // Allocate issued copies (each paired 1:1 with a new active loan)
  for (let i = 0; i < deltaIssued; i++) {
    const tempKey = `copy-${copies.length + 1}`;
    const bookRef = pickActiveBookRef(deltaAvailable + i);
    copies.push({
      tempKey,
      bookRef,
      accessionNumber: nextAccession(),
      status: 'issued',
    });
    plannedIssuedCopyRefs.push({ tempKey, bookKey: refKey(bookRef) });
  }

  for (let i = 0; i < deltaMaintenance; i++) {
    const tempKey = `copy-${copies.length + 1}`;
    const bookRef =
      archivedBookRefs.length > 0 && i === 0 && (copyCountByBookKey.get(refKey(archivedBookRefs[0]!)) ?? 0) === 0
        ? archivedBookRefs[0]!
        : pickActiveBookRef(deltaAvailable + deltaIssued + i);
    copies.push({
      tempKey,
      bookRef,
      accessionNumber: nextAccession(),
      status: 'maintenance',
    });
    allCopyRefsForHistory.push({ ref: { tempKey }, activeIssueDate: null });
  }

  for (let i = 0; i < deltaLost; i++) {
    const tempKey = `copy-${copies.length + 1}`;
    const bookRef = pickActiveBookRef(deltaAvailable + deltaIssued + deltaMaintenance + i);
    copies.push({
      tempKey,
      bookRef,
      accessionNumber: nextAccession(),
      status: 'lost',
    });
    allCopyRefsForHistory.push({ ref: { tempKey }, activeIssueDate: null });
  }

  // 7. Loans (744 returned + 40 active on-time + 16 active overdue = 800 total)
  const loans: PlannedLoan[] = [];

  // Allocate active loans first onto plannedIssuedCopyRefs
  const plannedActiveByMemberKey = new Map<string, number>();
  for (const [mId, cnt] of activeLoansByMember.entries()) {
    plannedActiveByMemberKey.set(`e:${mId}`, cnt);
  }

  let newOnTimeQuota = Math.min(desiredNewOnTime, deltaIssued);
  let newOverdueQuota = Math.min(desiredNewOverdue, deltaIssued - newOnTimeQuota);
  // If rounding left spare issued slots within deltaIssued, allocate to on-time
  while (newOnTimeQuota + newOverdueQuota < deltaIssued) {
    newOnTimeQuota++;
  }

  const findEligibleActiveStudent = (startIdx: number): { existingId: number } | { tempKey: string } | null => {
    for (let offset = 0; offset < activeStudentRefs.length; offset++) {
      const candidate = activeStudentRefs[(startIdx + offset) % activeStudentRefs.length]!;
      const k = refKey(candidate);
      const used = plannedActiveByMemberKey.get(k) ?? 0;
      if (used < 3) {
        plannedActiveByMemberKey.set(k, used + 1);
        return candidate;
      }
    }
    return null;
  };

  const issuedActiveDateByTempCopy = new Map<string, string>();
  let studentCursor = 0;

  for (let i = 0; i < deltaIssued; i++) {
    const issuedCopy = plannedIssuedCopyRefs[i]!;
    const memberRef = findEligibleActiveStudent(studentCursor++);
    if (!memberRef || staffIssuerIds.length === 0) break;

    const isOverdueSlot = i < newOverdueQuota;
    let issueDate: string;
    let renewalCount: 0 | 1 | 2;
    let dueDate: string;

    if (isOverdueSlot) {
      renewalCount = i % 4 === 0 ? 1 : 0;
      const loanDuration = 14 + renewalCount * 7;
      const overdueDays = randInt(rng, 1, 15);
      dueDate = addDaysYmd(snapshot.todayYmd, -overdueDays);
      issueDate = addDaysYmd(dueDate, -loanDuration);
    } else {
      renewalCount = i % 5 === 0 ? 1 : 0;
      const loanDuration = 14 + renewalCount * 7;
      const daysSinceIssue = renewalCount === 1 ? randInt(rng, 15, 20) : randInt(rng, 1, 13);
      issueDate = addDaysYmd(snapshot.todayYmd, -daysSinceIssue);
      dueDate = addDaysYmd(issueDate, loanDuration);
    }

    const issuedBy = staffIssuerIds[i % staffIssuerIds.length]!;
    issuedActiveDateByTempCopy.set(issuedCopy.tempKey, issueDate);

    loans.push({
      copyRef: { tempKey: issuedCopy.tempKey },
      memberRef,
      issuedBy,
      issueDate,
      dueDate,
      returnedAt: null,
      renewalCount,
      kind: isOverdueSlot ? 'active_overdue' : 'active_ontime',
    });
  }

  for (const copy of plannedIssuedCopyRefs) {
    allCopyRefsForHistory.push({
      ref: { tempKey: copy.tempKey },
      activeIssueDate: issuedActiveDateByTempCopy.get(copy.tempKey) ?? snapshot.todayYmd,
    });
  }

  // Returned historical loans (744 target total)
  const remainingReturnedSlots = Math.max(
    0,
    Math.min(
      APPROVED_TARGETS.loansReturned - existingReturnedLoans,
      remainingTotalLoansBudget - loans.length
    )
  );
  if (APPROVED_TARGETS.loansReturned - existingReturnedLoans > remainingReturnedSlots) {
    deviations.push(
      `Returned loans capped at +${remainingReturnedSlots} to preserve 800 total loan ceiling.`
    );
  }

  // Track existing copy intervals + natural signatures so returned loans are disjoint & idempotent
  const copyDateIntervals = new Map<string, Array<{ start: string; end: string }>>();
  const existingLoanSignatures = new Set<string>();
  for (const l of snapshot.loans) {
    const cKey = `e:${l.copyId}`;
    const list = copyDateIntervals.get(cKey) ?? [];
    const endDay = l.returnedAt ? l.returnedAt.slice(0, 10) : snapshot.todayYmd;
    list.push({ start: l.issueDate, end: endDay });
    copyDateIntervals.set(cKey, list);
    existingLoanSignatures.add(`e:${l.copyId}|e:${l.memberId}|${l.issueDate}`);
  }
  for (const c of allCopyRefsForHistory) {
    if (c.activeIssueDate && 'tempKey' in c.ref) {
      const k = refKey(c.ref);
      copyDateIntervals.set(k, [{ start: c.activeIssueDate, end: snapshot.todayYmd }]);
    }
  }

  const maxHistoryStart = addDaysYmd(snapshot.todayYmd, -(ROLLING_WINDOW_DAYS - 1));
  let attempts = 0;
  const maxAttempts = remainingReturnedSlots * 40 + 500;
  let returnedInserted = 0;

  while (returnedInserted < remainingReturnedSlots && attempts < maxAttempts) {
    attempts++;
    const copyEntry = allCopyRefsForHistory[attempts % allCopyRefsForHistory.length]!;
    const cKey = refKey(copyEntry.ref);
    const memberRef = allStudentRefs[(attempts * 3 + returnedInserted) % allStudentRefs.length]!;
    const mKey = refKey(memberRef);

    if (staffIssuerIds.length === 0) break;
    const issuedBy = staffIssuerIds[(attempts + returnedInserted) % staffIssuerIds.length]!;

    // Pick historical issue date within rolling 180d window, at least 3 days ago
    const upperOffset = copyEntry.activeIssueDate
      ? Math.max(3, Math.round((toEpochSeconds(`${snapshot.todayYmd} 00:00:00`) - toEpochSeconds(`${copyEntry.activeIssueDate} 00:00:00`)) / 86400) + 2)
      : 3;
    if (upperOffset >= ROLLING_WINDOW_DAYS - 2) continue;

    const daysAgo = randInt(rng, upperOffset, ROLLING_WINDOW_DAYS - 1);
    const issueDate = addDaysYmd(snapshot.todayYmd, -daysAgo);
    if (issueDate < maxHistoryStart) continue;

    const rRoll = rng();
    const renewalCount: 0 | 1 | 2 = rRoll < 0.8 ? 0 : rRoll < 0.95 ? 1 : 2;
    const dueDate = addDaysYmd(issueDate, 14 + renewalCount * 7);

    // Ensure return date <= todayYmd AND returned_at <= snapshot.nowTimestamp (Correction A)
    const borrowSpan = randInt(rng, 2, 16 + renewalCount * 7);
    let returnDate = addDaysYmd(issueDate, borrowSpan);
    if (returnDate > snapshot.todayYmd) {
      returnDate = snapshot.todayYmd;
    }
    const retHour = randInt(rng, 9, 18);
    const retMin = randInt(rng, 0, 59);
    let returnedAt = `${returnDate} ${pad2(retHour)}:${pad2(retMin)}:00`;
    if (returnedAt > snapshot.nowTimestamp) {
      returnedAt = snapshot.nowTimestamp;
      returnDate = returnedAt.slice(0, 10);
    }
    if (returnedAt < `${issueDate} 00:00:00`) continue;

    // Check disjoint intervals on this copy
    const existingList = copyDateIntervals.get(cKey) ?? [];
    const overlaps = existingList.some(
      (iv) => !(returnDate < iv.start || issueDate > iv.end)
    );
    if (overlaps) continue;

    const sig = `${cKey}|${mKey}|${issueDate}`;
    if (existingLoanSignatures.has(sig)) continue;

    existingLoanSignatures.add(sig);
    existingList.push({ start: issueDate, end: returnDate });
    copyDateIntervals.set(cKey, existingList);

    loans.push({
      copyRef: copyEntry.ref,
      memberRef,
      issuedBy,
      issueDate,
      dueDate,
      returnedAt,
      renewalCount,
      kind: 'returned',
    });
    returnedInserted++;
  }

  if (returnedInserted < remainingReturnedSlots) {
    deviations.push(
      `Generated ${returnedInserted} of ${remainingReturnedSlots} planned historical returned loans due to non-overlapping copy interval constraints.`
    );
  }

  // 8. Visits (1,500 total — strictly completed historical visits ONLY, Correction D)
  const visits: PlannedVisit[] = [];
  const neededVisits = Math.max(0, APPROVED_TARGETS.visitsTotal - snapshot.counts.visits);
  if (snapshot.counts.visits > APPROVED_TARGETS.visitsTotal) {
    deviations.push(
      `Existing visits (${snapshot.counts.visits}) exceed target ${APPROVED_TARGETS.visitsTotal}; existing rows preserved.`
    );
  }

  const memberVisitIntervals = new Map<string, Array<{ startSec: number; endSec: number }>>();
  const existingVisitSignatures = new Set<string>();
  for (const v of snapshot.visits) {
    const mKey = `e:${v.memberId}`;
    const list = memberVisitIntervals.get(mKey) ?? [];
    list.push({
      startSec: toEpochSeconds(v.checkIn),
      endSec: toEpochSeconds(v.checkOut ?? snapshot.nowTimestamp),
    });
    memberVisitIntervals.set(mKey, list);
    existingVisitSignatures.add(`${mKey}|${v.checkIn}`);
  }

  let visitAttempts = 0;
  const maxVisitAttempts = neededVisits * 20 + 500;
  while (visits.length < neededVisits && visitAttempts < maxVisitAttempts) {
    visitAttempts++;
    const memberRef = allStudentRefs[(visitAttempts * 5 + visits.length) % allStudentRefs.length]!;
    const mKey = refKey(memberRef);
    const daysAgo = randInt(rng, 0, ROLLING_WINDOW_DAYS - 1);
    const visitDate = addDaysYmd(snapshot.todayYmd, -daysAgo);
    const hour = weightedHourPick(rng);
    const minute = randInt(rng, 0, 59);
    const checkIn = `${visitDate} ${pad2(hour)}:${pad2(minute)}:00`;

    // Strictly completed visits capped at snapshot.nowTimestamp (Corrections A & D)
    const durationMin = randInt(rng, 25, 210);
    const candidateOut = addMinutesTimestamp(checkIn, durationMin);
    const checkOut = minTimestamp(candidateOut, snapshot.nowTimestamp);
    if (checkIn >= snapshot.nowTimestamp || checkOut <= checkIn) continue;

    const sig = `${mKey}|${checkIn}`;
    if (existingVisitSignatures.has(sig)) continue;

    const startSec = toEpochSeconds(checkIn);
    const endSec = toEpochSeconds(checkOut);
    if (endSec - startSec < 15 * 60) continue; // Ensure >= 15 min realistic visit

    const list = memberVisitIntervals.get(mKey) ?? [];
    const overlaps = list.some((iv) => !(endSec <= iv.startSec || startSec >= iv.endSec));
    if (overlaps) continue;

    existingVisitSignatures.add(sig);
    list.push({ startSec, endSec });
    memberVisitIntervals.set(mKey, list);

    visits.push({
      memberRef,
      checkIn,
      checkOut,
    });
  }

  const projectedCopiesByStatus: Record<CopyStatus, number> = {
    available: existingCopiesByStatus.available + deltaAvailable,
    issued: existingCopiesByStatus.issued + loans.filter((l) => l.returnedAt === null).length,
    maintenance: existingCopiesByStatus.maintenance + deltaMaintenance,
    lost: existingCopiesByStatus.lost + deltaLost,
  };

  const addedOnTime = loans.filter((l) => l.kind === 'active_ontime').length;
  const addedOverdue = loans.filter((l) => l.kind === 'active_overdue').length;
  const addedReturned = loans.filter((l) => l.kind === 'returned').length;

  return {
    snapshotCounts: { ...snapshot.counts },
    projectedCounts: {
      categories: snapshot.counts.categories + categories.length,
      authors: snapshot.counts.authors + authors.length,
      books: snapshot.counts.books + books.length,
      bookAuthors: snapshot.counts.bookAuthors + bookAuthors.length,
      bookCopies: snapshot.counts.bookCopies + copies.length,
      users: snapshot.counts.users + users.length,
      loans: snapshot.counts.loans + loans.length,
      visits: snapshot.counts.visits + visits.length,
    },
    deviations,
    categories,
    authors,
    books,
    bookAuthors,
    users,
    copies,
    loans,
    visits,
    summary: {
      existingCopiesByStatus,
      projectedCopiesByStatus,
      existingLoansByStatus: {
        returned: existingReturnedLoans,
        activeOnTime: existingOnTime,
        activeOverdue: existingOverdue,
      },
      projectedLoansByStatus: {
        returned: existingReturnedLoans + addedReturned,
        activeOnTime: existingOnTime + addedOnTime,
        activeOverdue: existingOverdue + addedOverdue,
      },
      existingOpenVisits,
      existingStudents: existingStudents.length,
      projectedStudents: existingStudents.length + users.length,
    },
  };
}

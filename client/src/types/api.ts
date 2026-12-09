export type UserRole = 'admin' | 'librarian' | 'student';

export interface SafeUser {
  userId: number;
  fullName: string;
  email: string;
  studentId: string | null;
  department: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CategoryDto {
  categoryId: number;
  categoryName: string;
  description: string | null;
  bookCount: number;
}

export interface AuthorDto {
  authorId: number;
  authorName: string;
  bookCount: number;
}

export interface BookDto {
  bookId: number;
  isbn: string;
  title: string;
  publisher: string | null;
  publicationYear: number | null;
  categoryId: number;
  categoryName: string;
  description?: string | null;
  isArchived: boolean;
  authors: string;
  authorList?: Array<{ authorId: number; authorName: string }>;
  totalCopies: number;
  availableCopies: number;
  issuedCopies: number;
  maintenanceCopies: number;
  lostCopies: number;
  createdAt: string;
}

export type CopyStatus = 'available' | 'issued' | 'maintenance' | 'lost';

export interface CopyDto {
  copyId: number;
  bookId: number;
  bookTitle: string;
  isbn: string;
  accessionNumber: string;
  status: CopyStatus;
  createdAt: string;
  activeLoanId: number | null;
  borrowerName: string | null;
  dueDate: string | null;
}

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

export interface DashboardAnalyticsDto {
  range: {
    from: string;
    to: string;
    timezone: string;
  };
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
    status: CopyStatus;
    count: number;
  }>;
}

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

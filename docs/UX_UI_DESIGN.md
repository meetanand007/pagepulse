# UX / UI Design Specification

## 1. Brand and visual direction

**Brand:** PagePulse  
**Product descriptor:** Library Usage Analytics & Management System  
**Tagline:** Turn library activity into useful insights.

Design should feel like a polished, modern library SaaS / operations dashboard—not a generic student CRUD template.

### Stitch UI workflow
Before writing the React UI pages (Milestone 6), we use **Stitch (`StitchMCP`)** to establish the PagePulse design system and generate core screen mockups:
1. Login & Student Registration
2. Staff Overview & Analytics Dashboard
3. Book Catalogue & Detail Drawer/Page
4. Circulation Desk (Issue / Return / Renew)
5. Student Dashboard & My Loans / Visits

Generated Stitch layouts serve as the visual blueprint, then are implemented cleanly using React, TypeScript, Tailwind CSS, Lucide React, and Recharts wired to the live Express API.

### Visual principles
- Calm, professional, data-forward.
- Clear hierarchy and generous spacing.
- Dense operational tables, balanced by readable cards.
- High contrast and accessible text.
- Use color to convey status, not as decoration.
- Responsive and usable on laptop, tablet, and mobile.
- Consistent icons from Lucide React; do not use emoji as UI icons.

### Palette
- Navy / dark ink: `#14243A`
- Primary blue: `#3867D6`
- Teal / emerald accent: `#16A085`
- Page background: `#F5F7FA`
- Surface: `#FFFFFF`
- Main text: `#172033`
- Muted text: `#667085`
- Border: `#E4E7EC`
- Success: `#16803C`
- Warning: `#B54708`
- Error: `#B42318`

Use semantic tokens rather than hardcoding colors in every component. Validate contrast before finalizing.

## 2. Application shell

### Admin / librarian shell
- Fixed or collapsible left sidebar on desktop (`#14243A` navy).
- Page header with page title, brief context, and primary action.
- Top-right user menu, role label (`Admin` or `Librarian`), and logout.
- Main content in a responsive grid.
- Mobile: sidebar becomes a drawer; table controls stack and tables scroll horizontally or switch to compact cards.

### Student shell
- Simpler navigation with overview, browse books, my active loans, borrowing history, my visits, and profile.
- Avoid exposing staff-only navigation.
- Personal dashboard emphasizes available catalogue, current loans, and upcoming due dates.

## 3. Navigation

### Public
- Login
- Student registration

### Admin / librarian
- Overview
- Books (active + archived filter)
- Categories (delete action shown to `admin` only)
- Authors
- Copies / inventory
- Members
- Staff & Users (**Admin only**: create/activate/deactivate librarians and students)
- Issue / return / renew
- Active loans
- Overdue loans
- Visits
- Analytics
- Reports

### Student
- My dashboard
- Browse books
- My active loans
- Borrowing history
- My visits
- Profile

Admin and librarian permissions are clearly distinguished in the UI, and every restriction is enforced by backend middleware.

## 4. Page patterns

### Dashboard
- KPI cards: titles, copies, available, issued, members, overdue, visits in range, active members, average borrowing days.
- Trend chart with selectable range (7d, 30d, 90d, current month, custom).
- Popular titles and category borrowing breakdown.
- Peak visiting hours (`Asia/Kolkata`).
- Member activity & copy availability breakdowns.
- Quick actions for authorized staff.

### Book catalogue
- Search title / ISBN.
- Filters: category, author, availability, archived status (staff).
- Table columns: title, ISBN, category, authors, total copies, available copies, status, actions.
- Add/edit forms with validation.
- Book detail page with physical copies and circulation summary.
- Confirmation before archive or delete; prevent deleting titles referenced by copies/history (`409 Conflict` feedback).

### Members & Staff management
- Members view: search by name or student ID; filters for department and active status.
- Member detail page: member info, active loans (and remaining quota out of 3), loan history, visits.
- Admin Staff & Users view: create librarian or student accounts, toggle `is_active` status (never deactivate own currently signed-in admin account).
- Never expose password hash or unnecessary personal data.

### Issue / return / renew
- Clear member selection (displaying active status, active loan count `/ 3`, and overdue warning) and available-copy selection.
- Show copy accession number, title, and calculated 14-day due date before confirming.
- Renewal shows current due date, remaining renewals (`/ 2`), and +7 day new due date.
- Issue/return/renew result must come from backend response.
- Handle unavailable copy, inactive member, loan cap (3), renewal cap (2), and overdue block errors gracefully.

### Student catalogue
- Search and filter active (non-archived) books.
- Availability status (`Available` / `All copies issued`).
- Book detail with author/category and copy summary.
- No promise of reservation or self-renewal since neither is in MVP.

### Analytics and reports
- Date-range controls (`Asia/Kolkata`).
- KPI summary.
- Charts with tooltips and readable labels.
- Tables for exact figures behind charts.
- CSV export.
- Show "No data for selected period" instead of fake chart values.

## 5. Component system

Create reusable components:
- `AppSidebar`, `MobileSidebar`, `AppHeader`
- `PageHeader`, `Breadcrumbs`
- `StatCard`, `ChartCard`
- `DataTable`, `TableToolbar`, `Pagination`
- `SearchInput`, `SelectFilter`, `DateRangePicker`
- `FormField`, `FormError`, `Dialog`, `ConfirmDialog`
- `StatusBadge`, `EmptyState`, `LoadingState`, `ErrorState`
- Toast feedback (`Sonner`) and skeleton loading

Keep shared components generic and feature components in their own folders.

## 6. Interaction standards

- Every visible button must perform a real action or be clearly disabled.
- Destructive and state-changing actions (archive, delete, return, deactivate) require confirmation.
- Forms show field-level validation.
- Disable submit while saving to prevent duplicate requests.
- Use toast plus inline error when appropriate.
- Preserve search/filter state when navigating back where practical.
- Use accessible labels, keyboard focus, and semantic HTML.
- Handle loading, empty, success, and error states for every API-driven page.

## 7. Responsive behavior

- Desktop: sidebar + multi-column dashboard.
- Tablet: collapsible sidebar and 2-column KPI grid.
- Mobile: drawer navigation, stacked cards, simplified chart layout, and horizontally scrollable or card-based tables.
- Avoid fixed widths that cause page-level horizontal overflow.

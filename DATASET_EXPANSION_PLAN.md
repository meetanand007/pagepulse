# PagePulse — Dataset Expansion Plan

> **STATUS: FINALIZED SPECIFICATION (PENDING GENERATOR & EXECUTION AUTHORIZATION)**  
> This specification incorporates all owner-approved targets, distributions, and safety corrections (**A–H**). No generator script has been created or run, no database mutations or backups have been executed, and live MySQL row counts have **not** been inspected (blocked by missing `server/.env`).

---

## 1. Non-Destructive Safety Rules & Execution Guardrails

1. **Preserve All Existing Records & Credentials:** Never run `TRUNCATE`, `DROP`, `DELETE`, or `UPDATE` against existing rows or user password hashes (`users`, `categories`, `authors`, `books`, `book_authors`, `book_copies`, `loans`, `visits`).
2. **Protect Core Project Files:** Never modify `database/schema.sql`, `database/views.sql`, `database/seed.sql`, `database/verify.sql`, `server/`, `package.json`, `package-lock.json`, or `.env*` files.
3. **Pre-Expansion Backup Gate:** Before any `--apply` run, capture and verify a full MySQL backup (e.g., `backups/pagepulse_before_expansion.sql`) using `mysqldump --single-transaction --routines --triggers --events --hex-blob`.
4. **Live Count Delta & Deviation Rule (Correction G):** Targets represent **final total counts**, not blind additions. The generator queries live `COUNT(*)` and per-status distributions first and inserts only remaining non-negative deltas (`MAX(0, target - existing)`). If existing live records already exceed a target or status bucket (e.g., more `lost` or `issued` copies than the target bucket), **existing records stay untouched**, only feasible remaining deltas are filled, and any deviation from the nominal breakdown is **explicitly reported**. Never force exact numbers via `UPDATE` or `DELETE` on pre-existing data.

---

## 2. Approved Total Targets & Exact Breakdowns

| Table | Approved Final Target | Exact Approved Breakdown / Derivation |
|---|---:|---|
| `categories` | **12** | Baseline/existing categories preserved + deterministic subjects up to `12` |
| `authors` | **50** | Existing authors preserved + distinct deterministic authors up to `50` |
| `books` | **150** | Existing titles preserved + synthetic demo titles up to `150` |
| `book_authors` | **Derived (~200–230)** | Valid M:N links: every generated book receives `1–3` authors (`>= 1` guaranteed) |
| `book_copies` | **350** | **Available: 263** · **Issued: 56** · **Maintenance: 21** · **Lost: 10** |
| `users` | **100** | All existing `admin` & `librarian` accounts preserved; **all new accounts are `student` only** |
| `loans` | **800** | **Returned: 744** · **Active on-time: 40** · **Active overdue: 16** (**Total active: 56**) |
| `visits` | **1,500** | Existing open/closed visits preserved + **completed historical visits only** up to `1,500` |

> **Strict Reconciliation Invariant:** `book_copies` with `status = 'issued'` (`56` target) **must always equal** the exact count of `loans` with `returned_at IS NULL` (`40` on-time + `16` overdue = `56` total active).

---

## 3. Approved Distributions & Data Rules

### 3.1 Categories (`12` Total)
- Preserve all existing categories (`UNIQUE KEY uq_categories_name`).
- Add deterministic subjects only up to `COUNT(*) = 12`, drawn from an ordered catalog (e.g., Artificial Intelligence & ML, Operating Systems & Architecture, Cybersecurity & Networks, Physics & Applied Sciences, Economics & Management, Literature & Academic Writing — skipping any `category_name` already present).

### 3.2 Authors (`50` Total)
- **Schema Constraint Note:** `authors.author_name` has a non-unique index (`idx_authors_name`) rather than a `UNIQUE` key.
- Under the generator's MySQL named lock (Section 5), load all existing `LOWER(TRIM(author_name))` values first and insert missing deterministic authors up to `COUNT(*) = 50` (skipping duplicates and avoiding concurrent double-inserts).

### 3.3 Books (`150` Total, Synthetic Demo Data — Correction F) & Book-Author Links
- **Synthetic Metadata Notice:** All newly generated titles, publishers, descriptions, and ISBN-shaped identifiers (e.g., `979-0000-XXXXX-C`, `<= 17` chars) are **synthetic demo data** matching `books.isbn` column constraints (`VARCHAR(17)`, `uq_books_isbn`). They are **not** claimed to be publisher-assigned real ISBNs.
- Distribute titles evenly across the `12` categories (~10–15 per category, weighted modestly toward core CS/Database/Engineering subjects).
- `publication_year`: `1985..2025` (valid under `chk_books_pub_year` `1450..2100`).
- `is_archived`: **~95% active (`0`)**, **~5% archived (`1`, ~7–8 total titles)**.
- `book_authors`: assign **1 author (~70%)**, **2 authors (~25%)**, or **3 authors (~5%)** from available `authors`, deduplicated against composite `PRIMARY KEY (book_id, author_id)`.

### 3.4 Physical Copies (`350` Total: `263` Available, `56` Issued, `21` Maintenance, `10` Lost)
- `accession_number`: reserved deterministic sequence **`ACC-EXP-0001` ... `ACC-EXP-XXXX`** (`uq_book_copies_accession`).
- Assign `1–5` copies per title across active titles (and at least `1` copy to every active book) so `SUM` reaches `350`.
- Compute remaining per-status deltas after reading live `book_copies` counts:
  - `neededAvailable = MAX(0, 263 - existingAvailable)`
  - `neededIssued = MAX(0, 56 - existingIssued)`
  - `neededMaintenance = MAX(0, 21 - existingMaintenance)`
  - `neededLost = MAX(0, 10 - existingLost)`
  - Cap total inserted copies at `MAX(0, 350 - existingTotalCopies)`. If existing rows skew buckets so an exact bucket target cannot be met without altering existing copies, preserve existing rows and report the exact variance (**Correction G**).
- Newly inserted copies targeted for `'issued'` (`neededIssued`) are initially inserted with `'issued'` status in the **same transaction** as their corresponding new active loan (`loans.returned_at IS NULL`), guaranteeing 1:1 parity without touching pre-existing copies unless a pre-existing `available` copy has no active loan and is intentionally checked out cleanly in-transaction (note: preferring newly inserted `issued` copies avoids mutating any pre-existing copy rows!).

### 3.5 Users (`100` Total — Students Only Added)
- **Preserve all existing `admin`, `librarian`, and `student` accounts** and their existing `password_hash` values untouched.
- **Role Policy:** **Zero additional `admin` or `librarian` accounts** will be created. All newly generated rows up to `100` total `users` are strictly `role = 'student'`.
- **Synthetic Student Fields:**
  - `is_active`: **~94% active (`1`)**, **~6% inactive (`0`)**.
  - `student_id`: reserved **`EXP2026001` ...** (satisfies `uq_users_student_id` & `chk_users_student_id`).
  - `email`: reserved **`student.expXXXX@exp.pagepulse.edu`** (`uq_users_email`).
  - `department`: balanced across academic departments (Computer Science, Database Systems, Information Technology, Data Science, Electronics, Mechanical Engineering, Civil Engineering, Mathematics).
  - **Password Handling (Strict):** Newly generated synthetic `@exp.pagepulse.edu` student accounts use a single `bcryptjs` hash (`cost = 10`) generated from `process.env.DEMO_USER_PASSWORD`.
    - **No hardcoded/default fallback password** in code: if `DEMO_USER_PASSWORD` is unset or shorter than 8 characters during `--apply`, abort immediately before opening writes.
    - **Never print or log** `DEMO_USER_PASSWORD` or `password_hash` values. Exclusive to non-production demo data.

### 3.6 Loans (`800` Total: `744` Returned, `40` Active On-Time, `16` Active Overdue)
All dates and timestamps use **`Asia/Kolkata` (`+05:30`)** within a rolling **180-day** historical window relative to `CURDATE()` / session `CURRENT_TIMESTAMP`.

- **Returned Loans (`744` target total, `returned_at IS NOT NULL`):**
  - `issue_date`: rolling `CURDATE() - 179` through `CURDATE() - 2`.
  - `renewal_count`: `0` (~80%), `1` (~15%), `2` (~5%).
  - `due_date`: `DATE_ADD(issue_date, INTERVAL 14 + 7 * renewal_count DAY)`.
  - **`returned_at` Future-Date Guard (Correction A):**
    - Generate return timestamps strictly inside `[CAST(issue_date AS DATETIME) + 09:00..18:00, LEAST(CURRENT_TIMESTAMP, DATE_ADD(due_date, INTERVAL 4 DAY))]`.
    - Explicitly verify in code and SQL before commit: **`returned_at >= CAST(issue_date AS DATETIME)` AND `returned_at <= CURRENT_TIMESTAMP`**. No returned loan may ever carry a future `returned_at`.
  - Sequential historical intervals on the same `copy_id` are non-overlapping (`prev.returned_at < next.issue_date`).
- **Active On-Time Loans (`40` target total, `returned_at IS NULL AND due_date >= CURDATE()`):**
  - `issue_date`: `CURDATE() - 1` through `CURDATE() - 13` (or up to `-20` with `renewal_count = 1`).
  - `due_date`: `>= CURDATE()` (`issue_date + 14 + 7 * renewal_count`).
- **Active Overdue Loans (`16` target total, `returned_at IS NULL AND due_date < CURDATE()`):**
  - `issue_date`: `CURDATE() - 16` through `CURDATE() - 38`.
  - `due_date`: `CURDATE() - 1` through `CURDATE() - 15` (`due_date >= issue_date`).
- **Foreign Keys & Business Rules:**
  - `issued_by`: strictly existing `admin` or `librarian` `user_id`s.
  - `member_id` (for active loans): strictly active `student` accounts (`role = 'student' AND is_active = 1`) with combined existing + new active loans **`<= 3` per student** (no student with an existing overdue loan receives extra active loans if maintaining realistic eligibility, or max 3 total enforced unconditionally).
  - `copy_id` (for active loans): strictly 1 active loan per copy (`uq_loans_active_copy`), paired 1:1 with `book_copies.status = 'issued'`. Never issue active loans to `maintenance`, `lost`, or already-issued copies, or to archived books.

### 3.7 Visits (`1,500` Total — Completed Historical Only, Correction D)
- **No Artificial Open Visits (Correction D):** The generator **must NOT insert any rows with `check_out IS NULL`**.
  - Existing open visits (`check_out IS NULL`) are preserved completely unchanged (`uq_visits_open_member`).
  - If existing open visits already exceed operational norms (e.g., high open count), the generator reports the count explicitly and leaves them untouched.
- **Completed Historical Visits (`check_out IS NOT NULL`) up to `1,500` total:**
  - Rolling **180-day** window in `Asia/Kolkata` (`+05:30`), strictly capped at **`check_out <= CURRENT_TIMESTAMP`**.
  - `check_in`: weighted between `08:00` and `20:30` IST (morning peak `10:00–13:00`, afternoon peak `14:00–17:30`) across `student` `member_id`s.
  - `check_out`: `check_in + 25..210` minutes, clamped `<= CURRENT_TIMESTAMP` and always `>= check_in` (`chk_visits_checkout_after_checkin`), avoiding overlapping intervals for the same `member_id`.

---

## 4. Pre-Insertion Integrity Gate (Correction E)

Before computing deltas or inserting any row (in **both `--dry-run` and `--apply`**), the generator executes read-only pre-flight integrity checks on existing live data:

1. **Timezone verification:** `SET time_zone = '+05:30'` and assert `@@session.time_zone = '+05:30'`.
2. **Staff availability check:** Confirm at least 1 active `admin` or `librarian` exists (`SELECT user_id FROM users WHERE role IN ('admin','librarian') AND is_active = 1`).
3. **Copy / Active-Loan 1:1 Parity:** Query `book_copies LEFT JOIN loans ... WHERE (status='issued' AND loan_id IS NULL) OR (status<>'issued' AND loan_id IS NOT NULL)` — expect **`0` rows**.
4. **Student Active-Loan Cap:** Query `SELECT member_id FROM loans WHERE returned_at IS NULL GROUP BY member_id HAVING COUNT(*) > 3` — expect **`0` rows**.
5. **Date, Renewal & Role Sanity:** Verify zero existing loans violate `due_date < issue_date`, `returned_at < CAST(issue_date AS DATETIME)`, `returned_at > CURRENT_TIMESTAMP`, `renewal_count > 2`, or reference non-staff `issued_by`, and zero visits violate `check_out < check_in`.

> **Abort Policy:** If **any** pre-existing integrity violation is found, **abort immediately and report the exact violation counts/IDs without attempting to repair or modify existing records**.

---

## 5. Concurrency Lock & Deterministic Idempotency (Correction C)

1. **MySQL Named Advisory Lock:**
   - Before planning/writing, acquire an exclusive session lock:
     `SELECT GET_LOCK('pagepulse_dataset_expansion', 5) AS acquired`
   - If `acquired !== 1`, abort immediately (prevents concurrent generator runs from racing on `authors` or target counts).
   - Always release via `SELECT RELEASE_LOCK('pagepulse_dataset_expansion')` in a `finally` block.
2. **Deterministic Seeded PRNG (`20261215`):**
   - Produces repeatable entity attributes, M:N author links, loan schedules, and visit timestamps.
3. **Natural-Key Deduplication Across All 8 Tables:**
   - `categories`: match `LOWER(TRIM(category_name))` against existing rows before insert (`uq_categories_name`).
   - `authors`: match `LOWER(TRIM(author_name))` against existing rows before insert (safe under named lock).
   - `books`: match `isbn` (`979-0000-...`, `uq_books_isbn`).
   - `book_authors`: match `(book_id, author_id)` `PRIMARY KEY`.
   - `book_copies`: match `accession_number` (`ACC-EXP-...`, `uq_book_copies_accession`).
   - `users`: match `email` (`*@exp.pagepulse.edu`, `uq_users_email`) and `student_id` (`EXP...`, `uq_users_student_id`).
   - **Historical `loans`:** Load existing `(copy_id, member_id, issue_date)` / `(copy_id, issue_date, due_date)` signatures from live `loans`; deterministic returned-loan slots compute an anchor `issue_date` + `copy_id` + `member_id` and skip any slot already present in the DB (plus enforce disjoint date windows per copy).
   - **Historical `visits`:** Load existing `(member_id, check_in)` keys from live `visits`; skip any slot whose `(member_id, check_in)` timestamp already exists or overlaps an existing session for that member.
4. **Safe Repeat Runs:** Re-running `--apply` when targets are already met inserts `0` rows across every table.

---

## 6. Read-Only Dry-Run & Explicit Apply Workflows (Correction B)

1. **Default Read-Only Mode (`--dry-run`):**
   - Uses **`SELECT` queries and in-memory simulation ONLY**.
   - Executes **zero** `INSERT`, `UPDATE`, `DELETE`, or rollback-based write simulations.
   - Connects under the same `+05:30` timezone, runs Section 4 Pre-Insertion Integrity Checks, computes exact deltas & deviations against live counts, simulates all constraint checks in memory, and prints:
     - Existing table counts & copy/loan status breakdown
     - Planned inserts per table (and any **Correction G** deviations)
     - Projected final counts
2. **Explicit Write Mode (`--apply`):**
   - Requires explicit `--apply` CLI flag AND `process.env.DEMO_USER_PASSWORD` (if new students are needed) AND verification confirmation of pre-expansion backup readiness.
   - Runs **one atomic transaction**: `BEGIN` → ordered inserts (`categories` → `authors` → `books` → `book_authors` → `users` → `book_copies` → `loans` → `visits`) → pre-commit SQL verification assertions → `COMMIT` (or immediate `ROLLBACK` on any error or assertion failure).

---

## 7. Pre-Commit & Post-Apply Verification

1. **In-Transaction Pre-Commit Assertions (before `COMMIT`):**
   - Zero `book_copies.status = 'issued'` vs `loans.returned_at IS NULL` mismatches.
   - Zero students with `> 3` active loans.
   - Zero returned loans with `returned_at > CURRENT_TIMESTAMP` or `returned_at < CAST(issue_date AS DATETIME)`.
   - Zero visits with `check_out < check_in` (and zero newly inserted open visits).
2. **Post-Apply Verification:**
   - Print side-by-side **Before vs. After** row counts across all 8 tables plus loan/copy status breakdowns and any reported deviations.
   - Run all verification queries in `database/verify.sql` (including all 8 `v_*` views and `EXPLAIN` plan checks).
   - Verify frontend compatibility against the expanded database (dashboard analytics KPIs/charts, `/staff/books` pagination, `/staff/circulation` & `/staff/visits` `EntityPicker` pagination across 100 users / 350 copies).

---

## 8. Tooling Verification Status (Correction H)

Inspected workspace packages read-only without modifying manifests or installing packages:
- **Declared in `server/package.json` & `server/package-lock.json`:** `bcryptjs` (`^2.4.3`), `mysql2` (`^3.11.5`), and `tsx` (`^4.19.2`) are already present in the existing server manifest — **zero new dependencies or `package.json` changes needed**.
- **Current installation state:** `Test-Path server\node_modules` returned **`False`** (`bcryptjs` and `tsx` binaries are not yet installed locally in `server/node_modules`).
- **Action needed when Phase 6 execution is authorized:** Run `npm ci` inside `server/` (installing strictly from existing `server/package-lock.json`) before executing any TypeScript/tsx generator script.

---

## 9. Summary Checkpoints Before Phase 6 Implementation

Before authorizing generator script creation and `--dry-run`:
1. Confirm this finalized `DATASET_EXPANSION_PLAN.md` meets all requirements (**Corrections A–H** and exact counts `744 / 40 / 16`, `263 / 56 / 21 / 10`).
2. Note the verified prerequisite for subsequent execution steps: configuring local `server/.env`, installing existing `server/` dependencies via `npm ci`, and taking a verified pre-expansion backup before `--apply`.

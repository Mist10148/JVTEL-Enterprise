# Phase 3 — Accounting and reports

**Goal:** turn the sales, purchases and expenses already in the system into proper books and reports the owner and bookkeeper can use.

**Before starting:** sit down with JVTEL's accountant/bookkeeper (or your instructor) for 30 minutes and confirm the chart of accounts and whether JVTEL is VAT-registered. Write the answers in the PRD's open items.

> Accounting tip for the whole team: every journal entry has **debits = credits**. If they don't match, don't save it.

## Overview

| Person | Tasks |
|--------|-------|
| [FS-AI](#fs-ai--fullstack--ai) | Natural-language reports · Shared report export helper |
| [BE-1](#be-1--backend) | Chart of accounts & journal · Auto-posting · Financial statements & tax summaries · AR/AP aging · Custom permissions & module toggles |
| [BE-2](#be-2--backend) | Expenses · Reports API · Reconciliation · Purchasing extras · Stock count · Customer notes & tags |
| [FE-1](#fe-1--frontend) | Accounts & ledger pages · Financial statements page · Customer notes & tags |
| [FE-2](#fe-2--frontend) | Expenses page · Reconciliation page · Stock count page |
| [FE-3](#fe-3--frontend) | Reports page · Permissions & modules settings |

---

## FS-AI — Fullstack + AI

### P3-AI-01 · Natural-language reports

**PRD:** AI-15 · **Files:** `public/api/ai/assistant.php`, `public/assets/js/admin/assistant.js` · **Depends on:** P3-BE2-02

- [ ] New intent `report` with fields like `{ "report": "top_sellers", "from": "2026-11-01", "to": "2026-11-07", "limit": 5 }`.
- [ ] Map each allowed report to a **function in BE-2's reports code** — never run SQL the model wrote.
- [ ] Check the role can see that report (same rules as the Reports page).
- [ ] Return the rows; the widget shows them as a table with a "Download CSV" button.

**Done when:** "top 5 sellers last week" returns a correct table for the owner and is refused for a technician.

---

### P3-AI-02 · Report export helper

**PRD:** DB-08, AC-05 · **Files:** `public/assets/js/admin/export.js` (new), `public/assets/css/admin.css` (print section, ask FE-3) · **Depends on:** —

- [ ] `downloadCsv(fileName, rows)` — turns an array of objects into CSV (wrap every value in quotes, double any `"` inside) and downloads it with a `Blob`.
- [ ] `printReport(title)` — adds a print-only header (business name, report title, date range, printed date) and calls `window.print()`.
- [ ] Share a small example in the PR so FE devs can use it on every report page.

**Done when:** FE-1, FE-2 and FE-3 all use the same helper for CSV and PDF.

---

## BE-1 — Backend

### P3-BE1-01 · Chart of accounts and journal

**PRD:** AC-02 · **Files:** `database/migrations/p3_accounting.sql`, `public/api/accounting.php` (new) · **Depends on:** —

**Tables**
- `accounts`: code, name, type (`asset`, `liability`, `equity`, `income`, `expense`), is_active.
- `journal_entries`: entry_date, description, source_type (`sale`, `purchase`, `expense`, `manual`), source_id, created_by.
- `journal_lines`: entry_id, account_id, debit, credit.

**Steps**
- [ ] Seed a simple chart: Cash on Hand, GCash, Maya, Bank, Inventory, Accounts Receivable, Accounts Payable, Owner's Capital, Sales, Repair Income, Cost of Goods Sold, Rent, Utilities, Salaries, Other Expenses.
- [ ] `src/Journal.php` with `Journal::post($date, $description, $sourceType, $sourceId, $lines)` that **refuses** to save if total debits ≠ total credits.
- [ ] `accounting.php`: list/edit accounts (owner, bookkeeper), manual journal entry, general ledger for one account with a running balance.

**Done when:** an unbalanced entry is rejected and the ledger shows a correct running balance.

---

### P3-BE1-02 · Auto-posting

**PRD:** AC-01 · **Files:** `public/api/sales.php`, `public/api/purchasing.php`, `public/api/expenses.php`, `public/api/repairs.php` · **Depends on:** P3-BE1-01, P3-BE2-01

Agree on these entries with BE-2 (who owns some of the files) and post them inside the same DB transaction:

| Event | Debit | Credit |
|-------|-------|--------|
| Sale | Cash / GCash / Maya / Bank (per payment) | Sales |
| Sale (cost) | Cost of Goods Sold | Inventory |
| Refund | Sales | Cash |
| Goods received | Inventory | Accounts Payable |
| Expense paid | Expense account | Cash / Bank |
| Repair released | Cash | Repair Income |

- [ ] Write one function per event in `Journal.php` (e.g. `Journal::postSale($saleId)`), so the other files only call one line.
- [ ] Add a one-time script to post entries for old sales from Phases 1–2.

**Done when:** after one sale, the trial balance still balances and Cash went up by the sale total.

---

### P3-BE1-03 · Financial statements and tax summaries

**PRD:** AC-05, AC-06 · **Files:** `public/api/accounting.php` · **Depends on:** P3-BE1-02

- [ ] `?report=trial_balance`, `?report=income_statement&from=&to=`, `?report=balance_sheet&as_of=`, `?report=cash_flow&from=&to=` (simple: cash in vs cash out by category).
- [ ] `?report=tax&from=&to=`: VAT (12%) or percentage tax (3%) summary depending on the business setting. Add a note in the response: "Summary only — confirm with your accountant."
- [ ] Owner and Bookkeeper only.

**Done when:** income statement profit equals sales minus cost minus expenses for the same dates.

---

### P3-BE1-04 · Accounts receivable / payable aging

**PRD:** AC-03, DB-07 · **Files:** `public/api/accounting.php` · **Depends on:** P3-BE1-02

- [ ] AP from received-but-unpaid purchase orders (add `paid_at` / `amount_paid` to POs in a migration, plus "Record payment").
- [ ] AR from sales or repairs not fully paid (if JVTEL allows credit — ask; if not, keep AR simple).
- [ ] Aging buckets: current, 1–30, 31–60, 61–90, 90+ days.

**Done when:** an unpaid PO from 45 days ago shows in the 31–60 bucket.

---

### P3-BE1-05 · Custom permissions and module toggles

**PRD:** US-05, ST-06 · **Files:** `src/Auth.php`, `public/api/settings.php` · **Depends on:** —

- [ ] `settings` key `permissions`: for each role, a list of allowed features (e.g. `"cashier": ["pos", "inventory_view", "customers"]`). Default = today's rules.
- [ ] Add `Auth::requirePermission('pos')` that checks this list. Replace `requireRole` calls step by step (one PR per area, test each).
- [ ] `settings` key `modules`: `repairs`, `purchasing`, `accounting` on/off. APIs for a turned-off module return 403 "This module is turned off".
- [ ] The owner always keeps every permission.

**Done when:** the owner can remove "returns" from cashiers and the cashier's return button and API both stop working.

---

## BE-2 — Backend

### P3-BE2-01 · Expenses

**PRD:** AC-04 · **Files:** `public/api/expenses.php` (new), `database/migrations/p3_expenses.sql` · **Depends on:** P3-BE1-01, P2-AI-01

- [ ] Table `expenses`: date, account_id (expense account), amount, paid_from (cash/bank/gcash), description, receipt_photo_url, created_by.
- [ ] CRUD for owner, manager, bookkeeper. Receipt photos uploaded with the Phase 2 upload API.
- [ ] Post a journal entry when created (P3-BE1-02).

**Done when:** an expense with a receipt photo shows in the expenses list and the ledger.

---

### P3-BE2-02 · Reports API

**PRD:** DB-07, DB-08, DB-09, SL-06 · **Files:** `public/api/reports.php` (new), `src/Reports.php` (new) · **Depends on:** —

- [ ] Put each report in its own function in `src/Reports.php` (FS-AI's AI reports call these too):
  - `salesSummary($from, $to, $groupBy)` — day / week / month
  - `topSellers($from, $to, $limit)`
  - `profitByProduct($from, $to)` and `profitByCategory($from, $to)` — hidden from cashiers
  - `staffPerformance($from, $to)` — sales per cashier, jobs released per technician
  - `paymentMethodTotals($from, $to)`
- [ ] `reports.php?type=...&from=&to=` checks the role for each report type and returns `{ columns: [...], rows: [...] }` so the frontend can show any report with one table function.
- [ ] `&format=csv` returns a CSV download instead of JSON.

**Done when:** every report has a CSV export and numbers match the dashboard for the same dates.

---

### P3-BE2-03 · Bank / e-wallet reconciliation

**PRD:** AC-07 · **Files:** `public/api/reconciliation.php` (new) · **Depends on:** P3-BE1-02

- [ ] Upload a CSV statement (GCash / bank export). Ask JVTEL for a sample file and support that format first.
- [ ] Match each line to payments by reference number, then by amount + date.
- [ ] Return three lists: matched, in statement but not in system, in system but not in statement.
- [ ] Save confirmed matches so they don't show again.

**Done when:** a sample GCash CSV matches the GCash payments of the same days.

---

### P3-BE2-04 · Purchasing extras

**PRD:** PU-05, PU-06 · **Files:** `public/api/purchasing.php` · **Depends on:** P2-BE2-05

- [ ] Supplier price history: list past unit costs for a product from received PO items.
- [ ] Suggested reorders: low-stock products with a suggested qty (`reorder_point * 2 - stock_qty`) and the last supplier — one click creates a draft PO.
- [ ] Supplier returns: return received items to a supplier (stock down, reason `return`, credit amount recorded).

**Done when:** "Create PO from low stock" makes a draft PO with the right products.

---

### P3-BE2-05 · Stock count sessions

**PRD:** IN-08 · **Files:** `public/api/stock-count.php` (new), `database/migrations/p3_stock_counts.sql` · **Depends on:** —

- [ ] Tables `stock_counts` (status `open` / `closed`, started_by) and `stock_count_lines` (product_id, system_qty, counted_qty).
- [ ] Start a count → copies current `stock_qty` as `system_qty` for every product (or one category).
- [ ] Save counted quantities as the staff counts.
- [ ] Close: variance report (`counted - system`), and on confirm creates `adjustment` stock movements for every difference (audit log).

**Done when:** a count with one missing item adjusts the stock by −1 and shows the variance.

---

### P3-BE2-06 · Customer notes and tags

**PRD:** CW-04 · **Files:** `public/api/customers.php`, `database/migrations/p3_customer_tags.sql` · **Depends on:** P2-BE2-01

- [ ] Add a `tags` column (`text[]` or jsonb) to customers. Notes already exist.
- [ ] Filter customers by tag (`?tag=VIP`).

**Done when:** customers can be tagged and filtered.

---

## FE-1 — Frontend

### P3-FE1-01 · Accounts and ledger pages

**PRD:** AC-02 · **Files:** `public/admin/accounting.html`, `public/assets/js/admin/accounting.js` · **Depends on:** P3-BE1-01

- [ ] Chart of accounts table grouped by type, add/edit account.
- [ ] Ledger view: choose account + date range → table of date, description, debit, credit, running balance.
- [ ] Manual journal entry form with lines; show "Debits ₱X / Credits ₱Y" live and disable Save until they match.

**Done when:** a bookkeeper can post a balanced manual entry and see it in the ledger.

---

### P3-FE1-02 · Financial statements page

**PRD:** AC-05, AC-06, AC-03 · **Files:** `public/admin/statements.html`, `public/assets/js/admin/statements.js` · **Depends on:** P3-BE1-03, P3-BE1-04, P3-AI-02

- [ ] Tabs: Income statement, Balance sheet, Cash flow, Tax summary, AR/AP aging.
- [ ] Date range picker; each statement laid out like a real statement (sections, subtotals, bold totals).
- [ ] Export CSV and Print/PDF with the shared helper.

**Done when:** the owner can print an income statement for last month.

---

### P3-FE1-03 · Customer notes and tags

**PRD:** CW-04 · **Files:** `public/admin/customers.html`, `public/assets/js/admin/customers.js` · **Depends on:** P3-BE2-06

- [ ] Add/remove tags as small badges on the profile, notes textarea, tag filter on the list.

**Done when:** filtering by "VIP" shows only VIP customers.

---

## FE-2 — Frontend

### P3-FE2-01 · Expenses page

**PRD:** AC-04 · **Files:** `public/admin/expenses.html`, `public/assets/js/admin/expenses.js` · **Depends on:** P3-BE2-01

- [ ] List with date range and category filters, total at the bottom.
- [ ] Add expense form with receipt photo upload (works with the phone camera: `<input type="file" accept="image/*" capture="environment">`).

**Done when:** an expense can be added from a phone with a photo of the receipt.

---

### P3-FE2-02 · Reconciliation page

**PRD:** AC-07 · **Files:** `public/admin/reconciliation.html`, `public/assets/js/admin/reconciliation.js` · **Depends on:** P3-BE2-03

- [ ] Upload CSV, pick account (GCash / bank).
- [ ] Three lists (matched / only in statement / only in system), each with counts and totals. Confirm button.

**Done when:** a bookkeeper can reconcile a week of GCash payments.

---

### P3-FE2-03 · Stock count page

**PRD:** IN-08 · **Files:** `public/admin/stock-count.html`, `public/assets/js/admin/stock-count.js` · **Depends on:** P3-BE2-05

- [ ] Start a count (all or one category). Big inputs for counted qty, usable on a phone while walking around the shop. Search / scan to jump to a product.
- [ ] Saves as you go (so a refresh doesn't lose work).
- [ ] Variance report with differences highlighted, then Confirm.

**Done when:** a full count can be done on a phone and closed with a variance report.

---

## FE-3 — Frontend

### P3-FE3-01 · Reports page

**PRD:** DB-07, DB-08, DB-09, SL-06 · **Files:** `public/admin/reports.html`, `public/assets/js/admin/reports.js` · **Depends on:** P3-BE2-02, P3-AI-02

- [ ] Report picker (only reports the role may see), date range, group by.
- [ ] One `renderTable(columns, rows)` function that can show any report.
- [ ] Simple CSS bar chart for sales over time (reuse the dashboard chart code).
- [ ] Export CSV and Print/PDF.

**Done when:** every report from the API can be viewed, exported and printed.

---

### P3-FE3-02 · Permissions and modules settings

**PRD:** US-05, ST-06 · **Files:** `public/admin/settings.html` (new tab — coordinate with FE-2), `public/assets/js/admin/permissions.js`, `public/assets/js/admin/layout.js` · **Depends on:** P3-BE1-05

- [ ] A grid: roles as columns, features as rows, checkboxes in between. Owner column is always checked and disabled.
- [ ] Module switches (Repairs, Purchasing, Accounting).
- [ ] Update `layout.js` so the sidebar uses the permissions and modules from the API instead of fixed role lists.

**Done when:** turning off Purchasing hides it from the sidebar for everyone.

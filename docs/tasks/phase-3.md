# Phase 3 — Finance Reporting and Controls Checklist

**Goal:** turn operational records into trusted accounting data, financial statements, reports, and configurable permissions.

## CJ — Lead / AI / Database

### Module and feature checklist

- [ ] Approve accounting/reporting migrations before implementation.
- [x] Review ledger constraints so journal entries cannot save unless debits equal credits.
- [ ] Review indexes and date-range query behavior for reports, aging, and reconciliation.
- [ ] Build safe natural-language report support using approved report functions, never model-generated SQL.
- [ ] Verify dashboard totals, report totals, and financial statements use consistent source data.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Accounting/reporting migrations | Shared database — no direct screen | Shared |
| Natural-language reports | Staff assistant, Reports | New |
| Export consistency | Reports, Financial Statements | New |

### Screen checklist

- [ ] AI report responses show date range, report meaning, loading/error state, and export/print handoff.

### Test and handoff checklist

- [ ] Test unauthorized report requests and inconsistent/empty data conditions.
- [ ] Approve database migration, report calculation, and export integration before merge.

## UX/UI Designer

### Module and feature checklist

- [ ] Design financial tables, date filters, subtotals/totals, print views, and beginner-friendly labels.
- [ ] Design stock count and reconciliation flows that make differences clear before confirmation.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Financial report layouts | Reports, Financial Statements, Ledger | New |
| Stock differences | Stock Count | New |
| Payment matching | Reconciliation | New |

### Screen checklist

- [ ] Review Expenses, Stock Count, Reconciliation, Ledger, Statements, Reports, Permissions, and Settings flows.

### Test and handoff checklist

- [ ] Check that a first-time owner/bookkeeper can understand totals, filters, and warnings.

## Frontend Lead

### Module and feature checklist

- [ ] Provide reusable report tables, chart patterns, date range controls, export controls, and print CSS.
- [ ] Provide mobile alternatives for wide financial tables without hiding important values.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Tables, charts, filters, exports | Reports, Financial Statements | New |
| Print presentation | Reports, Financial Statements, Ledger | New |
| Mobile finance layout | Expenses, Stock Count, Reconciliation | New |

### Screen checklist

- [ ] Ensure printed statements/reports have title, date range, readable totals, and no clipped tables.

### Test and handoff checklist

- [ ] Check keyboard operation, contrast, phone layout, and browser print preview.

## Sol — Full-stack Dev 1 — Customer improvements

### Module and feature checklist

- [x] Add staff notes and customer tags using approved database changes.
- [ ] Add tag filtering and ensure notes remain staff-only.
- [ ] Support approved customer-related report data without exposing private information publicly.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Customer notes and tags | Customer Profile | Expanded |
| Tag filtering | Customers | Expanded |
| Customer reporting support | Reports | New |

### Screen checklist

- [ ] **Customer Profile:** add/edit notes, add/remove tags, save feedback, permission rules, and history visibility.
- [ ] **Customer List:** tag filter, search, no-results state, and clear active-filter indicator.

### Test and handoff checklist

- [ ] Test notes/tags against role permissions and verify public endpoints never return them.

## Julia — Full-stack Dev 2 — Financial operations

### Module and feature checklist

- [ ] Build expenses with category/account, amount, payment source, receipt photo, and audit/ledger handoff.
- [ ] Build supplier price history, suggested reorders, and supplier returns.
- [ ] Build stock count sessions that compare system and counted quantity before creating adjustments.
- [ ] Build bank/e-wallet CSV import, match suggestions, unmatched lists, and confirmed reconciliation results.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Expense tracking | Expenses | New |
| Count and variance control | Stock Count | New |
| Bank/e-wallet matching | Reconciliation | New |
| Supplier prices, returns, reorders | Supplier History, Suggested Reorder, Supplier Return | New |

### Screen checklist

- [ ] **Expenses:** date/category filters, add form, receipt upload, total, loading/no-results/error states.
- [ ] **Stock Count:** category/all selection, searchable count inputs, save progress, variance view, confirmation.
- [ ] **Reconciliation:** CSV upload, account choice, matched/unmatched lists, totals, and confirm action.
- [ ] **Purchasing extras:** supplier price history, reorder suggestion, draft-PO action, supplier return reason/result.

### Test and handoff checklist

- [ ] Test invalid upload, duplicate reconciliation, cancelled count, and negative/invalid expense values.
- [ ] Ask CJ to review transactions/migrations and design leads to review phone stock-count flow.

## Czarina — Full-stack Dev 3 — Accounting reports and controls

**Progress (commit `61a5c7d`):** Added accounting and reports interfaces and APIs, permissions API code, and a finance migration. Calculations, access controls and database integration still need verification.

On 2026-11-05, owner accounting and permissions reads succeeded, while the tested cashier could not access accounting or permissions.

**2026-11-05 fix pass:** Unbalanced journals are rejected and balanced ones post; finance statements are refused for managers; module switches refuse every role and hide the module from the menu; system accounts cannot be deactivated; Reports and Audit now show tables with CSV export and the missing Permissions page was added. Still open: auto-posting purchases, expenses and refunds, AP aging, report print views and charts, and checking report totals against the dashboard.

### Module and feature checklist

- [x] Build chart of accounts and balanced manual journal entries.
- [ ] Auto-post sales, purchases, expenses, refunds, and released repairs to approved accounts.
- [ ] Build ledger, AR/AP aging, tax summary, financial statements, sales reports, and staff-performance reports.
- [x] Build custom permissions and module toggles; owner retains every permission.
- [x] Protect cost/profit/accounting data from unauthorized roles.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Accounts and journal entries | Chart of Accounts, Ledger, Manual Journal Entry | New |
| Statements and aging | Financial Statements | New |
| Operational/business reports | Reports | New |
| Role permissions and modules | Permissions, Module Settings | New |

### Screen checklist

- [ ] **Accounts/Ledger:** grouped accounts, add/edit, date range, debit/credit/running balance, balanced-entry feedback.
- [ ] **Financial Statements:** income statement, balance sheet, cash flow, tax, aging tabs, subtotals, exports/print.
- [ ] **Reports:** report picker, date/group filters, data table/chart, export, print, loading/no-results/error states.
- [x] **Permissions/Modules:** roles versus features matrix, disabled owner permissions, module switches, save confirmation.

### Test and handoff checklist

- [ ] Test unbalanced journal rejection, report role restrictions, aging buckets, and disabled-module API rejection.
- [ ] Ask CJ to validate financial/database integrity and design leads to review reports/print screens.

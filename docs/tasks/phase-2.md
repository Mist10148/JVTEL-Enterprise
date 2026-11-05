# Phase 2 — Operations Checklist

**Goal:** add repairs, customers, warranty, purchasing, sales corrections, audit history, and the staff AI assistant after Phase 1 is stable.

## CJ — Lead / AI / Database

### Module and feature checklist

- [ ] Review and approve migrations for customers, repairs, warranties, suppliers, purchase orders, returns, and audit data.
- [ ] Confirm new tables have `business_id`, timestamps, constraints, indexes, RLS, and seed-data decisions.
- [ ] Coordinate Supabase Storage for product, testimonial, repair-condition, and future receipt images.
- [ ] Build the staff assistant with role-safe data lookup, draft generation, and explicit confirmation before actions run.
- [ ] Keep AI from generating or running raw SQL; use approved server-side operations only.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Operational migrations and Storage | Shared database — no direct screen | Shared |
| Staff AI assistant | All admin screens as a shared widget | Shared |
| AI action confirmation | Staff assistant confirmation dialog | New |

### Screen checklist

- [ ] Staff assistant has clear loading, answer, error, confirmation, and cancel states.
- [ ] Confirmation view shows exactly what data/action will be saved before staff approve it.

### Test and handoff checklist

- [ ] Test that a cashier cannot get profit, accounting, or other restricted data through AI.
- [ ] Review integrations among repairs, warranty, customers, purchasing, stock, and audit log.

## UX/UI Designer

### Module and feature checklist

- [ ] Design simple flows for customer lookup, repair intake, repair status, warranty, purchasing, closing, and audit review.
- [ ] Define repair statuses, approval states, destructive-action confirmations, and phone-friendly form steps.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Customer profile | Customer Profile | New |
| Public tracking and warranty | Repair Tracker, Warranty | Expanded |
| Repair workflow | Repairs Board | Expanded |
| Repair intake and job details | Repair Intake, Repair Job | New |
| Purchasing and closing flows | Suppliers, Purchase Orders, Goods Receipt, End-of-Day | New |

### Screen checklist

- [ ] Review Customer Profile, Repair Intake, Repair Board, Tracker, Warranty, Supplier, PO, Goods Receipt, End-of-Day, Users, and Audit Log flows.
- [ ] Include empty/loading/error and permission-denied states.

### Test and handoff checklist

- [ ] Walk through normal shop scenarios with a cashier and technician perspective before final approval.

## Frontend Lead

### Module and feature checklist

- [ ] Provide shared status badges, workflow step indicators, dialogs, file inputs, searchable tables, and mobile form patterns.
- [ ] Standardize confirmation UI for refunds, voids, repair release, and purchase receiving.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Workflow status and confirmation UI | Repairs, purchasing, returns, closing screens | Shared |
| Upload and scan controls | Repair Intake, Inventory, POS | Expanded |
| Mobile operational layouts | Customer, repair, purchasing, audit screens | Shared |

### Screen checklist

- [ ] Repair and purchasing tables remain readable and actionable on phone.
- [ ] Camera/scan/upload controls have clear permissions and failure messages.

### Test and handoff checklist

- [ ] Review workflow screens for consistent buttons, status colors, keyboard use, and theme behavior.

## Sol — Full-stack Dev 1 — Customers and warranty

**Related progress (commit `61a5c7d`, CzarinaManingo):** Customer and warranty API code was added.

**2026-11-05 fix pass (built by CJ with approval):** Added staff warranty search, sale warranties at checkout, receipt numbers on repair warranties, the Customers and Warranty screens, the public tracker and warranty checker pages, and the Website inbox. Verified items are ticked.

### Module and feature checklist

- [x] Build customer create/search/update behavior with validation for contact details.
- [x] Show purchase, repair, and warranty history only to authorized staff.
- [x] Create warranty records from eligible sales/repairs and link claims to repair jobs.
- [x] Build public repair tracker and warranty checker with safe, limited public data.
- [x] Build website-content tools for authorized staff where assigned.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Customer records/history | Customers, Customer Profile | New |
| Public repair progress | Repair Tracker | Expanded |
| Warranty lookup | Warranty page | Expanded |
| Warranty claims and content tools | Warranty Claims, Website Content | New |

### Screen checklist

- [x] **Customers:** search by name/phone, customer creation, loading/no-results/error states.
- [x] **Customer Profile:** contact data, purchase history, repair history, warranty list, and allowed edit actions.
- [x] **Repair Tracker:** job-number input, safe status/timeline result, invalid-job message, and privacy-safe output.
- [x] **Warranty Checker/Claims:** IMEI/receipt lookup, coverage result, claim form/status for staff, and no-result state.

### Test and handoff checklist

- [x] Test public lookup never exposes another customer's private contact or internal repair data.
- [ ] Ask CJ to approve migrations/data safety and design leads to approve screens.

## Julia — Full-stack Dev 2 — Purchasing and sales operations

### Module and feature checklist

- [ ] Build returns, refunds, exchanges, and voids with stock correction and audit records.
- [ ] Build end-of-day cash count, expected-versus-actual result, and daily summary.
- [ ] Build suppliers, purchase requests, approvals, purchase orders, and goods receipt.
- [ ] Ensure stock rises only after goods receipt, not when a purchase order is merely created.
- [ ] Build quotations and manager approval for discounts above the configured limit.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Returns, refunds, and voids | Returns/Void screen | New |
| POS correction entry points | POS | Expanded |
| Daily closeout | End-of-Day Closing | New |
| Suppliers and buying | Suppliers, Purchase Requests, Purchase Orders, Goods Receipt | New |
| Quotations | Quotations | New |
| Discount approval | POS | Expanded |

### Screen checklist

- [ ] **Returns/Void:** find sale, choose correction, explain reason, confirm action, and show final result.
- [ ] **End-of-Day:** expected cash, counted cash input, difference, validation, and close confirmation.
- [ ] **Suppliers/POs:** supplier list/detail, draft/approval/order status, line items, and printable PO.
- [ ] **Goods Receipt:** PO selection, delivered quantities, shortage handling, confirmation, and stock-update result.
- [ ] **Quotations:** customer, items, totals, status, convert-to-invoice action, and discount approval state.

### Test and handoff checklist

- [ ] Test duplicate receipt, invalid quantity, unauthorized void, and partial delivery cases.
- [ ] Ask CJ to review stock/transaction integrity and design leads to review workflow screens.

## Czarina — Full-stack Dev 3 — Repairs and administration

**Progress (commit `61a5c7d`):** Added repair, user-management and audit interfaces and APIs, plus a database migration. The complete workflows, permissions and database integration still need verification.

On 2026-11-05, owner reads of repairs, customers, warranty, users and audit APIs succeeded; a temporary customer was created through the API and removed afterward.

**2026-11-05 fix pass:** Release now bills the current labor charge, money fields lock after release, parts can be returned so jobs can be cancelled, cashiers (not technicians) record repair payments, and only owners/managers approve warranty claims. The full repair workflow, user activation and password reset were verified live. Still open: IMEI/serial unit tracking, a parts and payments UI on the repair board (the API actions exist), job-slip printing and intake photos, and audit coverage for voids (no void feature yet).

### Module and feature checklist

- [x] Build repair jobs, status history, technician assignment, estimates, approval, parts, labor, and release behavior.
- [ ] Track IMEI/serial units and ensure part use reduces the correct inventory quantity.
- [x] Build staff user management, activation/deactivation, and owner-led password reset.
- [ ] Build audit logging for price changes, stock adjustments, voids, role changes, and other important actions.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Repair board | Repairs Board | Expanded |
| Repair intake and job updates | Repair Intake, Repair Job | New |
| IMEI and parts usage | Repair Job | New |
| Parts stock view | Inventory | Expanded |
| Staff access management | Users | New |
| Audit history | Audit Log | New |

### Screen checklist

- [ ] **Repair Board:** status columns/list, search/filter, assigned technician, overdue/ready signals, and no-jobs state.
- [ ] **Repair Intake/Job Slip:** customer/device/problem/IMEI/accessories/photos, validation, save, print/share action.
- [ ] **Repair Job:** status update, technician, estimate/approval, parts/labor, timeline, and release confirmation.
- [ ] **Users:** staff list, create/edit/deactivate controls, role picker, reset-password confirmation, owner-only access.
- [x] **Audit Log:** date/filter/search controls, actor/action/entity details, empty state, and read-only behavior.

### Test and handoff checklist

- [ ] Test technician/cashier/manager limits and ensure every important change has an audit record.
- [ ] Ask CJ to review migrations and design leads to review repair workflows.

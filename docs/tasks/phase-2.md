# Phase 2 — Operations

**Goal:** add the daily workflows needed by a gadget retail and repair shop: repairs, customers, warranty, purchasing, returns, audit history, and the staff AI assistant.

Start this phase only after Phase 1 is merged and working.

| Developer | Main Phase 2 work |
|---|---|
| CJ — Lead / AI | Staff assistant and safe AI actions |
| UX/UI Designer | Operations flows and mobile usability review |
| Frontend Lead | Shared operational UI and polish |
| Full-stack Dev 1 | Customers, warranty, tracker, content tools |
| Full-stack Dev 2 | Returns, closing, suppliers, purchasing, quotations |
| Full-stack Dev 3 | Repairs, IMEI/parts, users, audit log |

## CJ — Lead / AI

**What you own:** the role-aware assistant inside the ERP.

**Pages/screens:** staff assistant widget in the admin area.

**Features/modules:** safe data lookup, “how do I” guidance, draft messages/quotes/emails, confirmation before an AI-created action runs, and integration review. AI must use only data allowed for the signed-in role.
**PRD:** AI-10 to AI-14, ST-09.

**Finish when:** staff can use the assistant for allowed help/lookups, and it never performs a change without user confirmation.

**Help after your own tasks are done:** test role access and cross-module AI behavior.

## UX/UI Designer

**What you own:** simple, phone-friendly operations flows.

**Pages/screens:** customer profile, repair intake/job details, tracker, warranty, purchasing, end-of-day, and audit log.

**Features/modules:** wireframes, workflow steps, form labels, status colors, empty/error states, and usability review for shop staff.

**Finish when:** each operation has a clear path a new staff member can follow without training-heavy instructions.

**Help after your own tasks are done:** review final screens with real sample data.

## Frontend Lead

**What you own:** consistent operational UI.

**Pages/screens:** shared status badges, dialogs, forms, tables, camera/scan controls, and mobile layouts.

**Features/modules:** reusable patterns for workflows, responsive fixes, visual polish, and implementation support after feature owners finish their functional work.

**Finish when:** repair, purchasing, customer, and closing screens use the same understandable UI patterns.

**Help after your own tasks are done:** pair with full-stack developers to finish approved designs.

## Full-stack Dev 1 — Customers and warranty

**What you own:** customer records and customer-facing follow-up tools.

**Pages/screens:** Customers list/profile, public Repair Tracker, Warranty Checker, Warranty Claims, and website-content tools.

**Features/modules:** customer contact details, purchase/repair history, warranty records, claims, public repair progress, public warranty lookup, and editable website content.
**PRD:** PW-11, PW-12, CW-01 to CW-03, ST-05, ST-10.

**Finish when:** staff can find a customer and view their history; customers can safely check a repair or warranty without seeing private data.

**Help after your own tasks are done:** help polish customer-facing screens.

## Full-stack Dev 2 — Purchasing and sales operations

**What you own:** sales corrections, closeout, and buying stock.

**Pages/screens:** Returns/voids, End-of-Day Closing, Suppliers, Purchase Requests, Purchase Orders, Goods Receipt, and Quotations.

**Features/modules:** returns/refunds, voids, automatic stock correction, daily cash closing, supplier records, purchase approvals, POs, receiving, quotations, and discount approval.
**PRD:** SL-04, SL-05, SL-07, SL-08, PU-01 to PU-04.

**Finish when:** the team can correct a sale, close a day, order products, receive them, and see stock rise only after receipt.

**Help after your own tasks are done:** help apply final purchasing/POS design polish.

## Full-stack Dev 3 — Repairs and administration

**What you own:** repair-shop workflow and staff control.

**Pages/screens:** Repairs Board, Repair Intake, Repair Job/Job Slip, Users, and Audit Log.

**Features/modules:** repair tickets, status workflow, technician assignment, estimates/approval, parts and labor, IMEI/serial tracking, staff accounts/password reset, and audit history.
**PRD:** RP-01 to RP-06, IN-05 to IN-07, US-03, US-04.

**Finish when:** staff can take in, track, repair, and release a device while the system records who made important changes.

**Help after your own tasks are done:** help polish repair and admin screens.

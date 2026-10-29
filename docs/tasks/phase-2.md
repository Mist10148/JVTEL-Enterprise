# Phase 2 — JVTEL features

**Goal:** the features that make MSMease useful for a gadget + repair shop: repair tickets and the public tracker, warranty records and checker, IMEI tracking, customers, returns, purchasing, users & audit log, and the staff AI assistant.

**Start only after Phase 1 is merged and working.**

## Overview

| Person | Tasks |
|--------|-------|
| [FS-AI](#fs-ai--fullstack--ai) | File uploads · Staff assistant API · Assistant widget · Drafts & confirmed actions |
| [BE-1](#be-1--backend) | Audit log · Users & password reset · Repairs API · IMEI units & parts · Settings, services & dashboard additions |
| [BE-2](#be-2--backend) | Customers API · Warranty API · Returns & voids · End-of-day closing · Purchasing · Quotations & discount approval |
| [FE-1](#fe-1--frontend) | Customers page · Website content editor · Audit log page · End-of-day page |
| [FE-2](#fe-2--frontend) | Repair tracker · Warranty checker & claims · Users page · Purchasing pages · Settings additions |
| [FE-3](#fe-3--frontend) | Repairs board · Repair intake & job slip · POS upgrades · Camera barcode scanning |

### Database changes in this phase

New tables go in **new SQL files** in `database/migrations/`, never by editing `schema.sql` directly. Name them `p2_<topic>.sql` (e.g. `p2_purchasing.sql`). Every new table needs `business_id`, `created_at`, and must be added to the "enable row level security" list (copy the pattern at the bottom of `schema.sql`). Post in the group chat when you add one so everyone runs it on their Supabase project.

---

## FS-AI — Fullstack + AI

### P2-AI-01 · File uploads (Supabase Storage)

**PRD:** PW-06, RP-01, AC-04 · **Files:** `src/Storage.php` (new), `public/api/uploads.php` (new) · **Depends on:** —

Several features need photos (testimonials, repair condition photos, product images, later expense receipts). Build this once for everyone.

**Steps**
- [ ] Create a bucket in Supabase Storage named like `SUPABASE_STORAGE_BUCKET` (public read).
- [ ] `Storage::upload($tmpPath, $folder, $originalName)` sends the file with cURL to `{SUPABASE_URL}/storage/v1/object/{bucket}/{folder}/{newName}` using the **service role key** (server only), and returns the public URL.
- [ ] Generate a new random file name (`bin2hex(random_bytes(8))` + extension) — never use the user's file name directly.
- [ ] Only allow `jpg`, `jpeg`, `png`, `webp`; check with `mime_content_type()`. Max 3 MB.
- [ ] `uploads.php`: `POST` with `multipart/form-data` (field `file`, plus `folder` = `products` / `testimonials` / `repairs`). Signed-in staff only. Returns `{ "url": "..." }`.
- [ ] Add an `apiUpload(path, formData)` function to `api.js` (no JSON header, sends `FormData`).

**Done when:** an image uploaded from the admin appears at the returned URL; a `.php` or 10 MB file is rejected.

---

### P2-AI-02 · Staff assistant API

**PRD:** AI-10, AI-11, AI-12 · **Files:** `public/api/ai/assistant.php` · **Depends on:** P1-AI-01, P2-BE1-03

**How it works (two steps, so the AI never writes SQL)**
1. Ask Gemini to turn the question into an **intent** as JSON, e.g. `{ "intent": "stock_lookup", "product": "iPhone 15" }`.
2. PHP runs the **matching fixed query** for that intent (only if the user's role is allowed), then asks Gemini to answer using the result.

**Steps**
- [ ] Signed-in users only. Respect `settings.ai.assistant_enabled`.
- [ ] Make a list of allowed intents and which roles may use them:

  | Intent | Example question | Roles |
  |--------|------------------|-------|
  | `how_to` | "How do I add a product?" | all |
  | `stock_lookup` | "How many iPhone 15 in stock?" | all |
  | `repair_status` | "Is job 1042 ready?" | owner, manager, cashier, technician |
  | `sales_today` | "How much did we sell today?" | owner, manager, bookkeeper |
  | `profit_summary` | "What's our profit this week?" | owner, manager, bookkeeper |
  | `low_stock` | "What's running low?" | owner, manager, technician |
  | `draft` | "Write a reply to a customer asking for a discount" | all |

- [ ] First Gemini call: a system instruction that lists the intents and says "reply ONLY with JSON". Decode the reply; if it fails, treat it as `how_to`.
- [ ] If the role is not allowed for the intent, answer "Sorry, your role can't see that information." **without** running the query.
- [ ] Each intent is one PHP function with a prepared statement (reuse the same SQL ideas as the dashboard and inventory APIs).
- [ ] Second Gemini call: system instruction with the user's name and role, the query result as context, and "answer only from this data".
- [ ] For `how_to`, put a short help text about each admin page into the context (write it in a PHP array).
- [ ] Keep the last 10 messages in the session, like the public chatbot.

**Done when:** a cashier asking for profit is refused; an owner asking the same gets the right number; the assistant never runs SQL it wrote itself.

---

### P2-AI-03 · Assistant widget in the admin

**PRD:** AI-10 · **Files:** `public/assets/js/admin/assistant.js`, `public/assets/css/chatbot.css` · **Depends on:** P2-AI-02, P1-FE3-01

**Steps**
- [ ] Reuse as much as possible from the public chat widget (same look, different endpoint). Consider moving shared code into one function both widgets call.
- [ ] Ask FE-3 to load it from `layout.js` so it appears on every admin page.
- [ ] When the answer is a list (e.g. low stock), show it as a small table.

**Done when:** the assistant is available on every admin page and works on a phone.

---

### P2-AI-04 · Drafts and confirmed actions

**PRD:** AI-13, AI-14 · **Files:** `public/api/ai/assistant.php`, `public/assets/js/admin/assistant.js` · **Depends on:** P2-AI-02, P2-BE1-01 (audit log), P2-BE2-06 (quotations)

**Steps**
- [ ] `draft` intent: returns text with a "Copy" button (`navigator.clipboard.writeText`).
- [ ] New intent `create_quote`: the assistant **prepares** the quote (customer, items, prices from the database) and returns it as `{ "action": "create_quote", "preview": {...} }`.
- [ ] The widget shows the preview with **Confirm** and **Cancel** buttons. Only Confirm calls the real `quotations` endpoint.
- [ ] Record confirmed AI actions in the audit log with `action = 'ai_create_quote'`.

**Done when:** nothing is created until the user clicks Confirm, and the audit log shows who confirmed it.

---

## BE-1 — Backend

### P2-BE1-01 · Audit log

**PRD:** US-03 · **Files:** `src/Audit.php` (new), `public/api/audit.php` (new), plus small changes in `products.php`, `inventory.php`, `sales.php` · **Depends on:** —

**Steps**
- [ ] `Audit::log($action, $entity, $entityId, $oldValue, $newValue)` inserts into `audit_log` using the current user and business. Add it to `bootstrap.php`.
- [ ] Call it when:
  - a product's price changes (`price_change`, old and new price),
  - stock is adjusted (`stock_adjust`),
  - a sale is voided or refunded (`void_sale`, `refund_sale` — coordinate with BE-2),
  - a user's role or password is changed (`user_update`, `password_reset`).
- [ ] `GET audit.php` (owner, manager): newest first, filters `?user_id=`, `?action=`, `?from=&to=`, max 200 rows, include the user's name.

**Done when:** changing a price shows a row in the audit log with old and new values.

---

### P2-BE1-02 · Users and password reset

**PRD:** US-02, US-04 · **Files:** `public/api/users.php` (new) · **Depends on:** P2-BE1-01

| Method | Who | What |
|--------|-----|------|
| `GET users.php` | Owner | List staff (never return `password_hash`) |
| `POST users.php` | Owner | Create staff: name, email, role, temporary password |
| `PUT users.php?id=3` | Owner | Change name, role, active status |
| `POST users.php?id=3&reset_password=1` | Owner | Set a new temporary password |

**Steps**
- [ ] Hash passwords with `password_hash($password, PASSWORD_DEFAULT)`. Minimum 8 characters.
- [ ] Email must be unique within the business.
- [ ] The owner can't deactivate or demote themself (prevents locking everyone out).
- [ ] Log every change with `Audit::log`.
- [ ] Add `POST users.php?change_password=1` for **any** signed-in user to change their own password (needs current password).

**Done when:** the owner can create a cashier who can then sign in, and reset their password.

---

### P2-BE1-03 · Repairs API

**PRD:** RP-01 – RP-06, PW-11, DB-06 · **Files:** `public/api/repairs.php` · **Depends on:** P2-BE2-01 (customers)

| Method | Who | What |
|--------|-----|------|
| `GET repairs.php?job_no=JOB-1001` | **Public** | Tracker: job no, device, status, timeline (status + date only), promised date |
| `GET repairs.php` | Owner, Manager, Technician, Cashier | List jobs; filters `status`, `technician_id`, `search` |
| `GET repairs.php?id=5` | Staff | Full job + status log + parts used |
| `POST repairs.php` | Owner, Manager, Cashier, Technician | Intake: new job |
| `PUT repairs.php?id=5` | Owner, Manager, Technician | Update status, technician, estimate, approval, labor |
| `POST repairs.php?id=5&parts=1` | Owner, Manager, Technician | Use parts from inventory |

**Steps**
- [ ] Intake: customer (existing id or new name + phone → create customer), device, IMEI/serial, problem, condition notes, accessories, photo URLs, promised date. Job number from `settings.repair` (`JOB-` + next number), locked the same way as receipt numbers.
- [ ] Every status change inserts a `repair_status_log` row. Only allow moving forward in this order: `received → diagnosing → waiting_parts → repairing → ready → released` (or `cancelled` at any time).
- [ ] Can't move to `repairing` until `approved_at` is set (customer approved the estimate).
- [ ] Using parts: in a transaction, reduce part stock, add a `stock_movements` row with `reason = 'repair'` and `reference_id = job id`.
- [ ] On `released`: set `released_at` and ask BE-2's warranty helper to create the repair warranty (see P2-BE2-02).
- [ ] Public tracker must **not** show customer name, phone, price or notes.
- [ ] Add a "repair board" count to the dashboard: open, overdue (`promised_on < today` and not ready/released), ready for pickup.

**Done when:** a job goes through every status, parts reduce stock, and the public tracker shows the timeline.

---

### P2-BE1-04 · IMEI / serial units and parts

**PRD:** IN-06, IN-07 · **Files:** `public/api/inventory.php`, `public/api/products.php` · **Depends on:** P1-BE1-03

**Steps**
- [ ] For products with `is_serialized = true`, stock-in must include the IMEI/serial of each unit: `POST inventory.php` with `{ "product_id": 1, "units": ["3567...", "3567..."], "note": "..." }` → inserts `product_units` rows and increases stock by the number of units.
- [ ] Reject an IMEI that already exists for this business.
- [ ] `GET inventory.php?units=1&product_id=1&status=in_stock` lists units (for the POS to pick from).
- [ ] Parts (category type `part`) are already separate from retail stock; make sure the public Products page and POS never show them, and the repair parts picker only shows them.
- [ ] Tell BE-2: when a serialized item is sold, the sale must include `unit_id` and the unit's status becomes `sold`.

**Done when:** stock-in of 2 iPhones creates 2 units and stock goes up by 2.

---

### P2-BE1-05 · Settings, services and dashboard additions

**PRD:** ST-04, ST-05, ST-07, ST-09, ST-10, DB-05 · **Files:** `public/api/settings.php`, `public/api/services.php` (new), `public/api/dashboard.php`, `database/migrations/p2_services.sql` · **Depends on:** —

**Steps**
- [ ] **Services table** (`id, business_id, name, device, turnaround, starting_price, sort_order, is_published`) + `services.php` (public GET, owner/manager POST/PUT/DELETE). Seed it with the list FE-1 used in `services.js`.
- [ ] **Website content** (`settings` key `website_content`): Home hero text, About story text. Public GET, owner PUT.
- [ ] **Tax & invoicing** (`receipt` key): VAT on/off, rate, receipt prefix and footer text.
- [ ] **Inventory rules** (`inventory` key): default reorder point and unit list.
- [ ] **AI settings** (`ai` key): chatbot on/off, assistant on/off, tone, language.
- [ ] **CSV export/import** for products: `GET products.php?export=csv` (use `fputcsv` to `php://output` with a download header) and `POST products.php?import=csv` (read with `fgetcsv`, validate each row, report which rows failed).
- [ ] **Profit per product/category** for the dashboard (`revenue - unit_cost * qty`) — owner, manager, bookkeeper only.

**Done when:** each settings group can be read and saved, and CSV export opens in Excel.

---

## BE-2 — Backend

### P2-BE2-01 · Customers API

**PRD:** CW-03 · **Files:** `public/api/customers.php` (new) · **Depends on:** —

| Method | Who | What |
|--------|-----|------|
| `GET customers.php?search=juan` | Staff | Search by name or phone (for POS and repair intake) |
| `GET customers.php?id=3` | Staff | Profile + purchase history + repair history + warranties |
| `POST customers.php` | Staff | Create |
| `PUT customers.php?id=3` | Owner, Manager, Cashier | Update |

**Steps**
- [ ] Phone numbers: remove spaces and dashes before saving so searching works.
- [ ] Warn (don't block) if a customer with the same phone already exists — return the existing one.
- [ ] Update `sales.php` so a sale can include `customer_id`.

**Done when:** the POS can attach a customer and the profile shows that sale.

---

### P2-BE2-02 · Warranty API

**PRD:** CW-01, CW-02, PW-12 · **Files:** `src/Warranty.php` (new), `public/api/warranty.php`, `public/api/sales.php` · **Depends on:** P2-BE1-04

**Steps**
- [ ] `Warranty::create($sourceType, $sourceId, $serialOrImei, $receiptNo, $days, $coverage)` inserts into `warranties` with `starts_on = today` and `ends_on = today + days`. Add it to `bootstrap.php`.
- [ ] When a sale is created, call it for every item whose product has `warranty_days > 0` (inside the same transaction).
- [ ] BE-1 calls it when a repair is released (default 30 days, configurable).
- [ ] `GET warranty.php?q=3567...` (public): search by IMEI/serial **or** receipt number. Return only: product/device name, starts_on, ends_on, `is_active` (today ≤ ends_on), coverage text. Rate-limit by session like the chatbot.
- [ ] Warranty claim: `POST warranty.php?claim=1` (staff) creates a repair job linked to the warranty (store the warranty id in the job's `condition_notes` or add a `warranty_id` column in a migration).

**Done when:** selling an item with a warranty makes the public warranty checker find it by IMEI and by receipt number.

---

### P2-BE2-03 · Returns, refunds and voids

**PRD:** SL-04 · **Files:** `public/api/sales.php` · **Depends on:** P2-BE1-01

**Steps**
- [ ] `POST sales.php?id=12&void=1` (owner, manager): same-day mistakes. Sets status `voided`, puts all stock back (`stock_movements` reason `return`), sets serialized units back to `in_stock`. Requires a reason. Audit log.
- [ ] `POST sales.php?id=12&return=1` (owner, manager, cashier) with the items + quantities being returned. Puts stock back, sets status `partially_refunded` or `refunded`, records the refund amount. Can't return more than was sold.
- [ ] Use a transaction for both.

**Done when:** returning one of two items puts that one back in stock and the sale shows "partially refunded".

---

### P2-BE2-04 · End-of-day closing

**PRD:** SL-05 · **Files:** `public/api/closing.php` (new), `database/migrations/p2_cash_closings.sql` · **Depends on:** —

**Steps**
- [ ] Table `cash_closings`: `business_id, closing_date, user_id, expected_cash, counted_cash, difference, totals_by_method (jsonb), notes, created_at`.
- [ ] `GET closing.php?date=2026-11-05`: totals per payment method for that day, number of sales, refunds, and **expected cash**.
- [ ] `POST closing.php`: saves the counted cash and difference. Only one closing per day (return an error if it exists).

**Done when:** the expected cash matches the cash sales of the day.

---

### P2-BE2-05 · Purchasing

**PRD:** PU-01 – PU-04 · **Files:** `public/api/purchasing.php` (new), `database/migrations/p2_purchasing.sql` · **Depends on:** P2-BE1-04

**Tables:** `suppliers` (name, contact person, phone, email, terms), `purchase_orders` (po_no, supplier_id, status: `draft`, `approved`, `received`, `cancelled`, total, created_by, approved_by), `purchase_order_items` (po_id, product_id, qty, unit_cost, qty_received).

**Steps**
- [ ] Suppliers CRUD (owner, manager).
- [ ] Create a PO as `draft` (owner, manager — or a "purchase request" by other staff). Manager/owner approves.
- [ ] **Goods receipt:** `POST purchasing.php?id=4&receive=1` with received quantities (and IMEIs for serialized items). Stock goes up **only** here, with `stock_movements` reason `purchase`. Update `cost_price` to the new unit cost.
- [ ] PO number like `PO-000001` (same locking idea as receipts; add a `po` key to `settings`).
- [ ] GET a single PO with everything the printable PO page needs.

**Done when:** receiving a PO increases stock; a draft PO does not.

---

### P2-BE2-06 · Quotations and discount approval

**PRD:** SL-07, SL-08 · **Files:** `public/api/quotations.php` (new), `database/migrations/p2_quotations.sql`, `public/api/sales.php` · **Depends on:** P2-BE2-01

**Steps**
- [ ] Tables `quotations` + `quotation_items` (similar to `sales` / `sale_items`, status `open`, `converted`, `expired`, valid until date).
- [ ] Create / list / view quotations (staff).
- [ ] `POST quotations.php?id=3&convert=1` → returns the items so the POS can load them into the cart; marks the quote `converted` after the sale is completed (send `quotation_id` with the sale).
- [ ] **Discount limit:** add `max_cashier_discount_percent` to the `receipt` settings. If a cashier's discount is bigger, the sale needs `approved_by` — a manager's email + password checked with `password_verify` in the same request. Log it in the audit log.

**Done when:** a quote can become a sale in one click, and a big cashier discount is blocked without manager approval.

---

## FE-1 — Frontend

### P2-FE1-01 · Customers page

**PRD:** CW-03 · **Files:** `public/admin/customers.html`, `public/assets/js/admin/customers.js` · **Depends on:** P2-BE2-01

- [ ] Search box + results table (name, phone, email, number of purchases).
- [ ] Add / edit customer in a `<dialog>`.
- [ ] Profile view: contact info, purchase history (link to receipts), repair history (link to job), active warranties.

**Done when:** you can find a customer by phone and see everything they bought.

---

### P2-FE1-02 · Website content editor

**PRD:** ST-10 · **Files:** `public/admin/website.html`, `public/assets/js/admin/website.js`, `public/assets/js/pages/home.js`, `about.html`, `services.js`, `faq.js` · **Depends on:** P2-BE1-05, P2-AI-01

- [ ] New tabs on the Website page: **Home & About text**, **Services** (add/edit/delete/reorder), **FAQs** (add/edit/delete/reorder — ask BE-2 to add PUT/DELETE to `faqs.php`).
- [ ] Testimonials tab: replace the photo URL field with a real upload using `apiUpload`.
- [ ] Update the public Home, About and Services pages to load their text and services from the API instead of fixed HTML / arrays.

**Done when:** changing the About text in the admin changes the public About page.

---

### P2-FE1-03 · Audit log page

**PRD:** US-03 · **Files:** `public/admin/audit.html`, `public/assets/js/admin/audit.js` · **Depends on:** P2-BE1-01

- [ ] Owner and Manager only.
- [ ] Table: date/time, user, action, item, old value → new value (show JSON as readable text like `price: 49990 → 47990`).
- [ ] Filters: user, action, date range.

**Done when:** a price change made on the Inventory page shows here.

---

### P2-FE1-04 · End-of-day closing page

**PRD:** SL-05 · **Files:** `public/admin/closing.html`, `public/assets/js/admin/closing.js` · **Depends on:** P2-BE2-04

- [ ] Date picker (default today). Shows totals per payment method and expected cash.
- [ ] Cash count form: inputs for each bill/coin (₱1000, ₱500, ₱200, ₱100, ₱50, ₱20, coins) that add up automatically.
- [ ] Shows the difference in green (exact), or red (short / over). Notes field. Save button.
- [ ] Printable summary (`@media print`).

**Done when:** a cashier can close the day and print the summary.

---

## FE-2 — Frontend

### P2-FE2-01 · Public repair tracker

**PRD:** PW-11 · **Files:** `public/track.html`, `public/assets/js/pages/track.js` · **Depends on:** P2-BE1-03

- [ ] Form: job number input → `apiGet('repairs.php?job_no=' + encodeURIComponent(jobNo))`.
- [ ] Show device, current status (big badge), promised date, and a vertical timeline of all steps — done steps filled, future steps grey.
- [ ] Support `track.html?job=JOB-1001` (so the job slip can have a QR code / link to it).
- [ ] Friendly "We couldn't find that job number" message.

**Done when:** a customer can see their repair progress on a phone.

---

### P2-FE2-02 · Warranty checker and claims

**PRD:** PW-12, CW-02 · **Files:** `public/warranty.html`, `public/assets/js/pages/warranty.js`, `public/admin/warranty.html`, `public/assets/js/admin/warranty.js` · **Depends on:** P2-BE2-02

- [ ] Public: enable the checker form from Phase 1. Show "Covered until {date}" (green) or "Expired on {date}" (grey).
- [ ] Admin: search warranties by IMEI / receipt, see details, and a "Start claim" button that creates a linked repair job.

**Done when:** a sold item's warranty can be checked publicly and claimed in the admin.

---

### P2-FE2-03 · Users page

**PRD:** US-02, US-04 · **Files:** `public/admin/users.html`, `public/assets/js/admin/users.js` · **Depends on:** P2-BE1-02

- [ ] Owner only. Table of staff: name, email, role, active, last login.
- [ ] Add staff / edit staff dialogs (role dropdown, active checkbox).
- [ ] "Reset password" shows the new temporary password once so the owner can give it to the staff member.
- [ ] A "My account" section (all roles, can live in the topbar menu) to change your own password.

**Done when:** the owner can add a technician who can sign in and only sees the technician menu.

---

### P2-FE2-04 · Purchasing pages

**PRD:** PU-01 – PU-04 · **Files:** `public/admin/purchasing.html`, `public/assets/js/admin/purchasing.js`, `public/admin/po-print.html` · **Depends on:** P2-BE2-05

- [ ] Tabs: **Suppliers** (table + add/edit) and **Purchase orders** (list with status filter).
- [ ] New PO form: pick supplier, add product lines (search like the POS), qty, unit cost, live total.
- [ ] Approve button (owner/manager only).
- [ ] Receive form: received qty per line (and IMEI inputs for serialized items — one input per unit).
- [ ] Printable PO page (like the receipt page).

**Done when:** a PO can be created, approved, received and printed.

---

### P2-FE2-05 · Settings page additions

**PRD:** ST-04, ST-05, ST-07, ST-09 · **Files:** `public/admin/settings.html`, `public/assets/js/admin/settings.js` · **Depends on:** P2-BE1-05

- [ ] New sections: Tax & invoicing, Inventory rules, AI assistant settings, Logo upload (`apiUpload`).
- [ ] CSV: "Export products" button and an "Import products" file input that shows which rows failed.
- [ ] Group sections with headings or tabs so the page doesn't get too long.

**Done when:** every new setting saves and loads again after refresh.

---

## FE-3 — Frontend

### P2-FE3-01 · Repairs board

**PRD:** RP-02, RP-03, DB-06 · **Files:** `public/admin/repairs.html`, `public/assets/js/admin/repairs.js` · **Depends on:** P2-BE1-03

- [ ] Board view: one column per status (Received, Diagnosing, Waiting for parts, Repairing, Ready). Each card: job no, device, customer, technician, promised date (red if overdue).
- [ ] On phones show a list with a status filter instead of columns.
- [ ] Filter: "My jobs" for technicians, technician dropdown for managers.
- [ ] Clicking a card opens the job detail: info, photos, status timeline, "Move to next status" button with a note, estimate + "Customer approved" button, add parts (parts picker), labor charge.

**Done when:** a technician can move a job from Received to Ready on a phone.

---

### P2-FE3-02 · Repair intake and job slip

**PRD:** RP-01, RP-04 · **Files:** `public/admin/repair-new.html`, `public/assets/js/admin/repair-new.js`, `public/admin/job-slip.html` · **Depends on:** P2-BE1-03, P2-BE2-01, P2-AI-01

- [ ] Intake form: find or add customer (search by phone), device, IMEI/serial, problem, condition notes, accessories received (checkboxes: charger, case, SIM tray, box…), condition photos (upload with `apiUpload`, show thumbnails), estimate, promised date.
- [ ] After saving, open the printable **job slip**: job no, customer, device, problem, accessories, estimate, terms, and the tracker link `track.html?job=...` (optionally a QR code image).

**Done when:** a job can be created at the counter and the customer gets a printed slip with the job number.

---

### P2-FE3-03 · POS upgrades

**PRD:** SL-04, SL-07, SL-08, IN-06, CW-03 · **Files:** `public/admin/pos.html`, `public/assets/js/admin/pos.js`, `public/admin/sales.html` · **Depends on:** P2-BE1-04, P2-BE2-01, P2-BE2-03, P2-BE2-06

- [ ] **Customer:** search box to attach a customer (or "Walk-in"), with a quick "Add customer" dialog.
- [ ] **IMEI:** adding a serialized product opens a picker of its in-stock units; the chosen IMEI shows in the cart line.
- [ ] **Quotation:** "Save as quote" button and "Load quote" (enter quote number → loads cart).
- [ ] **Discount approval:** if the API says approval is needed, show a dialog for a manager's email + password and resend.
- [ ] **Sales history page** (`sales.html`): list of sales with date filter, open receipt, Void / Return buttons (return dialog lets you pick items and quantities).

**Done when:** a serialized phone sold with a customer attached creates a warranty that the public checker can find.

---

### P2-FE3-04 · Camera barcode scanning

**PRD:** IN-05 · **Files:** `public/assets/js/admin/scanner.js` (new), `pos.js`, `inventory.js` · **Depends on:** P2-FE3-03

- [ ] A "Scan" button opens the phone camera and reads barcodes with the browser's `BarcodeDetector` API (works in Chrome on Android).
- [ ] If `BarcodeDetector` is not supported, hide the button (USB scanners still work by typing into the search box).
- [ ] Export one function `scanBarcode()` that returns the code, so both POS and Inventory can use it.
- [ ] Always stop the camera when the dialog closes.

**Done when:** scanning a product's barcode with a phone adds it to the POS cart.

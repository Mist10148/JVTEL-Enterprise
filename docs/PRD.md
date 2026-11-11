> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# MSMease — Product Requirements Document (PRD)

> **AI-powered web application for MSME sales, inventory, and service management with role-based access and real-time reporting.**

| | |
|---|---|
| **Product** | MSMease |
| **Pilot client** | JVTEL Enterprise — gadget retail & repair, 2nd Floor, Marymart Mall, Valeria St., Iloilo City |
| **Project type** | Web Development Final Project |
| **Stack** | HTML5 · CSS3 · Vanilla JavaScript · PHP 8 · PostgreSQL (Supabase) · Google Gemini |
| **Document status** | Draft v1.0 |
| **Last updated** | 2026-10-29 |

---

## Table of contents

1. [Overview](#1-overview)
2. [Problem statement](#2-problem-statement)
3. [Goals and non-goals](#3-goals-and-non-goals)
4. [Users and roles](#4-users-and-roles)
5. [Scope and release phases](#5-scope-and-release-phases)
6. [Functional requirements](#6-functional-requirements)
7. [AI requirements (Gemini)](#7-ai-requirements-gemini)
8. [Non-functional requirements](#8-non-functional-requirements)
9. [System architecture](#9-system-architecture)
10. [Data model](#10-data-model)
11. [API endpoints](#11-api-endpoints)
12. [Open items and information needed from JVTEL](#12-open-items-and-information-needed-from-jvtel)
13. [Success metrics and acceptance criteria](#13-success-metrics-and-acceptance-criteria)

---

## 1. Overview

MSMease is a mini ERP for micro, small and medium enterprises (MSMEs). It has **two parts on one shared database**:

1. **Public website** for customers — product catalog, services, warranty checker, testimonials, FAQ and an AI chatbot.
2. **Internal ERP** for staff and owner — POS, inventory, repairs, purchasing, accounting, dashboard, settings and an AI assistant.

A product added in the inventory appears on the public website automatically, so nothing is entered twice. The system is designed as **multi-tenant** (`business_id` on every table) so the same app can serve other MSMEs after the JVTEL pilot.

## 2. Problem statement

- JVTEL Enterprise has an active Facebook page (~9.9K followers, 557 posts, 100% recommend) but **no official website**. Customers cannot browse products, check stock, or track repairs outside Messenger.
- Sales, stock and repair jobs are tracked manually, which makes it hard to know real-time stock levels, which items sell, and which repairs are overdue.
- Phones and tablets are high-value items; without **IMEI/serial tracking**, warranty and return disputes are hard to settle.
- The owner has no single dashboard showing today's sales, profit, low stock and open repairs.

## 3. Goals and non-goals

### Goals

| # | Goal |
|---|------|
| G1 | Give JVTEL a professional public website covering all required pages of the final project. |
| G2 | Provide a working ERP core: inventory, POS, receipts and a dashboard that update in real time. |
| G3 | Keep website catalog and inventory in sync from one database. |
| G4 | Enforce role-based access so each staff member sees only what they need. |
| G5 | Add AI (Google Gemini) as a public FAQ chatbot and a role-aware staff assistant. |
| G6 | Keep the stack simple: HTML5, CSS3, vanilla JS, PHP and PostgreSQL — no frameworks or build tools. |

### Non-goals (for this project)

- Native mobile apps (the site is responsive instead).
- Online payments / checkout for website visitors (catalog is browse-only; buying happens in-store or via Messenger).
- Replacing an accountant — tax helpers are summaries only.
- Full BIR certification of receipts (format must be confirmed with an accountant before going live).

## 4. Users and roles

| Role | Who | Main needs | Access |
|------|-----|-----------|--------|
| **Visitor** | Public customers | Browse products/services, check warranty or repair status, ask questions | Public website only |
| **Owner** | Business owner | Full overview, profit, settings, user management | Everything |
| **Manager** | Store supervisor | Run daily operations, approve discounts/POs, reports | All except business-level settings and user management |
| **Cashier** | Front-desk staff | POS checkout, receipts, returns, customer lookup | Sales, customers, stock view (no cost/profit) |
| **Technician** | Repair staff | Job tickets, status updates, parts usage | Repairs, parts inventory, warranty claims |
| **Bookkeeper** | Accountant / bookkeeper | Ledger, expenses, AP/AR, financial reports | Accounting and reports (read-only on sales/inventory) |

## 5. Scope and release phases

| Phase | Scope | Why |
|-------|-------|-----|
| **1 — MVP** | All public website pages, product catalog, basic inventory, POS, receipts, simple dashboard, basic settings, light/dark mode, public FAQ chatbot | Covers the final project requirements and a working ERP core |
| **2** | Repair tickets & public tracker, warranty records & checker, customers, purchasing, roles & audit log, staff AI assistant | JVTEL-specific value |
| **3** | Accounting, reconciliation, financial statements, full settings & customization | Needs an accountant's input |
| **4** | AI forecasting & reorder suggestions, multi-branch, offline POS / PWA, SMS notifications | Differentiators and polish |

> Priorities below: **H** = High, **M** = Medium, **L** = Low. Phase number in brackets.

## 6. Functional requirements

### 6.1 Public website

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| PW-01 | **Home** — hero banner, featured products, services overview, hours, call to action | H | 1 |
| PW-02 | **About** — shop story, team, location with embedded Google Map | H | 1 |
| PW-03 | **Products** — live catalog from inventory with photos, prices and in-stock status | H | 1 |
| PW-04 | **Services** — repair categories with turnaround times and starting prices | H | 1 |
| PW-05 | **Contact** — phone numbers, email, Messenger link, contact form, hours | H | 1 |
| PW-06 | **Testimonials** — customer reviews with photos; shown only after admin approval | H | 1 |
| PW-07 | **Warranty & guarantee** — coverage by product/repair, duration, conditions | H | 1 |
| PW-08 | **FAQ & inquiry** — searchable FAQ plus AI chatbot | H | 1 |
| PW-09 | **Search & filtering** — keyword search; filter by brand, category, price range, availability | H | 1 |
| PW-10 | **Light/dark mode** toggle that remembers the visitor's choice (`localStorage`) | H | 1 |
| PW-11 | **Repair status tracker** — check progress by job number | M | 2 |
| PW-12 | **Warranty checker** — enter IMEI or receipt number to see coverage | M | 2 |

### 6.2 Sales and invoicing

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| SL-01 | POS checkout: item search or barcode scan, multiple items, discounts; usable on tablet/phone | H | 1 |
| SL-02 | Split payments across cash, GCash, Maya, card, bank transfer | H | 1 |
| SL-03 | Auto-numbered, printable invoices/receipts (save as PDF via browser print) | H | 1 |
| SL-04 | Returns, exchanges and credit notes with automatic stock adjustment | H | 2 |
| SL-05 | End-of-day closing: cash count, expected vs actual, daily summary | H | 2 |
| SL-06 | Automatic daily/weekly/monthly sales reports | H | 1 |
| SL-07 | Quotations convertible to invoice in one click | M | 2 |
| SL-08 | Percent/fixed discounts with manager approval above a set limit | M | 2 |

### 6.3 Inventory

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| IN-01 | Real-time stock: every sale, purchase, return and adjustment writes a `stock_movements` row | H | 1 |
| IN-02 | Low-stock alerts based on per-item reorder point | H | 1 |
| IN-03 | Product variants (storage, color, condition) | H | 1 |
| IN-04 | "Publish" flag syncs items to the public Products page | H | 1 |
| IN-05 | Barcode/QR scanning with phone camera or USB scanner | H | 2 |
| IN-06 | Serial/IMEI tracking per unit | H | 2 |
| IN-07 | Parts inventory (screens, batteries) separate from retail stock | H | 2 |
| IN-08 | Stock count sessions with variance report | M | 3 |
| IN-09 | Branch transfers; batch/expiry tracking (toggle for other MSMEs) | L | 4 |

### 6.4 Repair and service management

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| RP-01 | Job ticket intake: customer, device, IMEI, problem, condition photos, accessories received | H | 2 |
| RP-02 | Status workflow: Received → Diagnosing → Waiting for parts → Repairing → Ready → Released, each timestamped | H | 2 |
| RP-03 | Technician assignment and workload view | H | 2 |
| RP-04 | Repair estimate and recorded customer approval before work starts | H | 2 |
| RP-05 | Parts deducted from inventory; labor added to final invoice | H | 2 |
| RP-06 | Repair warranty starts automatically on release | H | 2 |
| RP-07 | SMS/email notification when ready for pickup | M | 4 |

### 6.5 Purchasing

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| PU-01 | Supplier list with contacts and terms | H | 2 |
| PU-02 | Purchase orders, printable / emailable | H | 2 |
| PU-03 | Goods receipt against PO; stock rises only when received | H | 2 |
| PU-04 | Purchase requests with manager approval | M | 2 |
| PU-05 | Supplier price history; suggested reorders from low stock | M | 3 |
| PU-06 | Supplier returns and credits | L | 3 |

### 6.6 Accounting and finance

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| AC-01 | Auto-posted journal entries from sales, purchases and expenses | H | 3 |
| AC-02 | Editable chart of accounts and general ledger | M | 3 |
| AC-03 | Accounts receivable / payable with aging | M | 3 |
| AC-04 | Expense tracking with receipt photo upload | M | 3 |
| AC-05 | Income statement, balance sheet, cash flow; export to PDF/CSV | M | 3 |
| AC-06 | VAT / percentage tax summaries for the bookkeeper | M | 3 |
| AC-07 | Bank / e-wallet reconciliation via CSV import | L | 3 |

### 6.7 Reporting dashboard

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| DB-01 | Today's sales total and transaction count | H | 1 |
| DB-02 | Best sellers and slow movers | H | 1 |
| DB-03 | Low-stock / out-of-stock widgets | H | 1 |
| DB-04 | Mobile-readable layout | H | 1 |
| DB-05 | Profit per product and category (hidden from cashiers) | H | 2 |
| DB-06 | Repair board: open, overdue, ready for pickup | H | 2 |
| DB-07 | Cash flow summary; aging receivables/payables | M | 3 |
| DB-08 | Export any report to CSV/PDF | M | 3 |
| DB-09 | Staff performance (sales per cashier/technician) | L | 3 |

### 6.8 Customers and warranty

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| CW-01 | Warranty records start automatically from sale/repair date, tied to IMEI/serial | H | 2 |
| CW-02 | Warranty claims linked to a repair ticket | H | 2 |
| CW-03 | Customer profiles with purchase and repair history | M | 2 |
| CW-04 | Staff notes and tags on customers | L | 3 |
| CW-05 | Loyalty points / referrals | L | 4 |

### 6.9 Users, roles and audit log

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| US-01 | Secure login per staff member (PHP session, `password_hash`) | H | 1 |
| US-02 | Role-based access: Owner, Manager, Cashier, Technician, Bookkeeper | H | 1 |
| US-03 | Audit log: who changed a price, voided a sale or adjusted stock, and when | H | 2 |
| US-04 | Password reset (owner resets staff passwords) | H | 2 |
| US-05 | Owner-editable custom permissions per role | M | 3 |
| US-06 | Auto sign-out after inactivity | L | 1 |

### 6.10 Settings and customization

| ID | Requirement | Priority | Phase |
|----|-------------|----------|-------|
| ST-01 | Business profile: name, logo, brand colors, address, contacts, hours | H | 1 |
| ST-02 | Appearance: light/dark mode per user | H | 1 |
| ST-03 | Payment methods on/off (cash, GCash, Maya, card, bank) | H | 1 |
| ST-04 | Tax & invoicing: VAT/non-VAT, rates, numbering, receipt template | H | 2 |
| ST-05 | CSV import/export for products and customers | H | 2 |
| ST-06 | Module toggles (repairs, batch/expiry, multi-branch) | M | 3 |
| ST-07 | Inventory rules: default reorder points, units, categories | M | 2 |
| ST-08 | Notification preferences per role | M | 4 |
| ST-09 | AI assistant settings: on/off, data access limits, tone, language | M | 2 |
| ST-10 | Website content editor for Home/About/Services/FAQ text and testimonials | M | 2 |

## 7. AI requirements (Gemini)

MSMease uses the **Google Gemini API** (`generateContent` REST endpoint) called **only from PHP**. The API key lives in `.env` and is never sent to the browser.

There are two separate bots because customers and staff need different things and different access.

### 7.1 Public FAQ chatbot (Phase 1)

| ID | Requirement |
|----|-------------|
| AI-01 | Floating chat widget on every public page. |
| AI-02 | Answers **only** from FAQ entries, published products (name, price, availability) and the warranty policy, injected into the prompt as context. |
| AI-03 | Never reveals cost prices, stock counts beyond "in stock / out of stock", or any internal data. |
| AI-04 | When it cannot answer, it hands over to Messenger or the Contact form with a link. |
| AI-05 | Rate-limited per session (e.g., 20 messages / 10 min) to protect the API quota. |

### 7.2 Staff / admin assistant (Phase 2)

| ID | Requirement |
|----|-------------|
| AI-10 | Floating chat inside the ERP that answers "how do I…" questions. |
| AI-11 | Data lookup by chat ("How many iPhone 15 in stock?", "Is job 1042 ready?"). PHP runs a **whitelisted** query for the detected intent — the model never writes raw SQL. |
| AI-12 | **Role-aware**: only data the signed-in user's role may see is put into context (a cashier cannot get profit figures). |
| AI-13 | Draft helper: customer messages, quotes, supplier emails, product descriptions. |
| AI-14 | Actions (e.g., create a quote or PO) are prepared by the assistant but **run only after the user confirms**, and are recorded in the audit log. |
| AI-15 | Natural-language reports ("top 5 sellers last week") returned as a table. (M, Phase 3) |
| AI-16 | Reorder suggestions, smart repair quotes, anomaly alerts. (L, Phase 4) |

### 7.3 Prompt design

- A **system instruction** per bot defines persona, allowed topics, tone (friendly, Taglish-friendly), and refusal rules.
- Context is built server-side per request; conversation history is kept in the PHP session (last ~10 turns).
- Model and generation settings (`GEMINI_MODEL`, temperature, max tokens) are configurable via `.env`.

## 8. Non-functional requirements

| Area | Requirement |
|------|-------------|
| **Responsive** | Mobile-first CSS (Flexbox/Grid); usable from 360px wide. POS and dashboard work on phones/tablets. |
| **Theming** | Light/dark mode via CSS custom properties and a `data-theme` attribute; choice saved in `localStorage`. |
| **Security** | PDO prepared statements only; `password_hash`/`password_verify`; session regeneration on login; CSRF token on state-changing requests; role check in every API endpoint; output escaped in the browser (`textContent`, not `innerHTML`, for user data); `.env` and `src/` outside the web root. |
| **Privacy** | Customer phone/email visible only to staff roles; AI context never includes other customers' personal data. |
| **Performance** | Public pages load in < 3s on 4G; API responses < 500ms for typical queries; indexed foreign keys. |
| **Accessibility** | Semantic HTML5, alt text, labels on all inputs, keyboard-navigable, WCAG AA contrast in both themes. |
| **Browser support** | Latest Chrome, Edge, Firefox, Safari (desktop and mobile). |
| **Maintainability** | No frameworks; one CSS file per area; one JS module per page; small reusable PHP helpers in `src/`. |
| **Data integrity** | Stock changes and sales written inside DB transactions; ledger entries tie back to source transactions. |

## 9. System architecture

```
┌─────────────────────────────┐        fetch (JSON)        ┌──────────────────────────────┐
│  Browser                    │ ─────────────────────────▶ │  PHP API  (public/api/*.php) │
│  HTML5 + CSS3 + vanilla JS  │ ◀───────────────────────── │  src/ helpers: Env, Database,│
│  public/*.html, admin/*.html│                            │  Auth, Response, Gemini      │
└─────────────────────────────┘                            └──────────────┬───────────────┘
                                                                          │ PDO (pgsql, SSL)
                                              ┌───────────────────────────┼────────────────────┐
                                              ▼                           ▼                    ▼
                                   ┌──────────────────────┐   ┌───────────────────┐  ┌──────────────────┐
                                   │ Supabase PostgreSQL  │   │ Supabase Storage  │  │ Google Gemini API│
                                   │ (all business data)  │   │ (photos/uploads)  │  │ (chatbot, assist)│
                                   └──────────────────────┘   └───────────────────┘  └──────────────────┘
```

| Layer | Technology | Notes |
|-------|-----------|-------|
| Markup | HTML5 | Static pages, semantic elements |
| Styling | CSS3 | Custom properties for theming; no CSS framework |
| Client logic | Vanilla JavaScript (ES modules) | `fetch` wrapper in `assets/js/api.js` |
| Server | PHP 8.1+ | No framework, no Composer; JSON endpoints |
| Database | PostgreSQL on Supabase | Accessed via PDO `pgsql` |
| File storage | Supabase Storage | Product, testimonial and repair photos |
| AI | Google Gemini API | Called from PHP via cURL |
| Auth | PHP sessions | `users` table with hashed passwords and roles |

## 10. Data model

All tables carry `business_id` (multi-tenant) plus `created_at` / `updated_at`. Full DDL is in [`database/schema.sql`](../database/schema.sql).

| Table | Purpose | Key columns |
|-------|---------|-------------|
| `businesses` | Tenant / shop profile | name, logo_url, address, contacts, hours, theme colors, vat_registered |
| `users` | Staff accounts | name, email, password_hash, role, is_active, last_login_at |
| `categories` | Product / service categories | name, type (product, part, service) |
| `products` | Catalog items and parts | sku, barcode, name, brand, category_id, cost_price, selling_price, stock_qty, reorder_point, is_serialized, is_published, image_url |
| `product_units` | Individual serialized units (IMEI) | product_id, serial_or_imei, status (in_stock, sold, returned, defective) |
| `stock_movements` | Every stock change | product_id, qty_change, reason (sale, purchase, return, adjustment, repair), reference_id, user_id |
| `customers` | Customer profiles | name, phone, email, notes |
| `sales` | Sale header / receipt | receipt_no, customer_id, cashier_id, subtotal, discount, tax, total, status |
| `sale_items` | Lines on a sale | sale_id, product_id, unit_id, qty, unit_price, discount |
| `payments` | Split payments | sale_id, method (cash, gcash, maya, card, bank), amount, reference |
| `repair_jobs` | Repair tickets | job_no, customer_id, device, imei, problem, accessories, technician_id, estimate, approved_at, status |
| `repair_status_log` | Status timeline | job_id, status, note, user_id, created_at |
| `warranties` | Warranty coverage | source_type (sale, repair), source_id, serial_or_imei, starts_on, ends_on |
| `testimonials` | Reviews for the website | customer_name, rating, message, photo_url, is_approved |
| `faqs` | FAQ entries (also AI context) | question, answer, sort_order, is_published |
| `inquiries` | Contact form submissions | name, email, phone, message, status |
| `settings` | Key/value business settings | key, value (JSONB) |
| `audit_log` | Who did what | user_id, action, entity, entity_id, old_value, new_value |

Migrations in `database/migrations/` add the AI tables (001–003); repair parts and payments, chart of accounts, journals, expenses, role permissions and warranty claims (004–006). Supplier and purchase-order tables are still to come with the purchasing module.

## 11. API endpoints

All endpoints live in `public/api/`, return JSON `{ "ok": bool, "data": …, "error": … }`, and check the session and feature permission before doing anything. The complete list of actions, parameters and default role access is in the [API reference](API.md).

| Endpoint | Methods | Access | Purpose |
|----------|---------|--------|---------|
| `auth/login.php`, `auth/logout.php`, `auth/me.php` | POST / POST / GET | Public / Signed in | Sign in, sign out, current user with permissions |
| `site.php` | GET | Public | Store details, published FAQs, service categories |
| `products.php` | GET | Public | Published catalog with search and filters (no cost or quantities) |
| `inventory.php` | GET, POST, PUT | Owner, Manager; Cashier view; Technician parts view | Products, stock adjustments, movements, low stock |
| `sales.php` | GET, POST | Owner, Manager, Cashier | POS checkout, sales history, receipts |
| `repairs.php` | GET, POST, PUT | Owner, Manager, Cashier (intake, payments), Technician (own jobs); Public GET by `job_no` | Repair jobs, parts, release, payments, tracker |
| `customers.php` | GET, POST, PUT | Owner, Manager, Cashier, Technician (view) | Customer profiles and history |
| `warranty.php` | GET, POST, PUT | Public lookup; staff search and claims (approve/deny: Owner, Manager) | Warranty checker and claims |
| `testimonials.php` | GET, POST, PUT | Public (approved, submit) / Owner, Manager (moderate) | Reviews |
| `inquiries.php` | POST / GET, PUT | Public (submit) / Owner, Manager | Contact form and inbox |
| `dashboard.php` | GET | Owner, Manager, Bookkeeper | KPI widgets |
| `accounting.php`, `reports.php` | GET, POST, PUT / GET | Owner, Bookkeeper; reports also Manager | Ledger, journals, expenses, reports |
| `users.php`, `permissions.php`, `settings.php`, `audit.php` | various | Owner (audit also Manager) | Staff, role permissions, settings, audit log |
| `ai/chatbot.php` | POST | Public | Public FAQ chatbot (Gemini) |
| `ai/assistant.php`, `ai/settings.php`, `ai/knowledge.php` | POST / GET, PUT | Signed in / Owner | Staff assistant, AI controls, knowledge base |

## 12. Open items and information needed from JVTEL

- [ ] Customer reviews and testimonials, with photos and permission to use them
- [ ] Warranty and guarantee details: which products, how long, what is covered, accepted payment types
- [ ] FAQ content: common customer questions and answers
- [ ] Inventory list: brands, models, prices, stock counts and product photos
- [ ] Repair price list and typical turnaround times
- [ ] How they currently record sales and stock
- [ ] VAT-registered or non-VAT (affects invoicing and tax features)
- [ ] Logo, brand colors and official store photos
- [ ] Staff roles (owner, cashier, technician) for permission setup
- [ ] **Compliance:** BIR-compliant receipt/invoice format to be confirmed with an accountant before going live

### Known business details (from verification report)

| | |
|---|---|
| Address | 2nd Floor, Marymart Mall, Valeria Street, Iloilo City Proper, Iloilo City |
| Hours | Mon–Sun 9:00 AM – 6:00 PM (repair techs from 10:00 AM) |
| Contact | 0916-563-8486 / 0930-849-3100 · jvtelenterprise062426@gmail.com · Messenger: JVTEL enterprise |
| Products | Brand-new Android phones, iPhones, tablets, IT products and accessories (with store warranty) |
| Services | Repairs for cellphones, laptops and tablets |

## 13. Success metrics and acceptance criteria

### Final project acceptance (Phase 1)

- [ ] All required pages exist and work: Home, About, Products, Services, Contact.
- [ ] Added pages: Testimonials (with photos), Warranty & Guarantee, FAQ & Inquiry (with AI bot).
- [ ] Search and product/service filtering work on the Products and Services pages.
- [ ] Light/dark mode toggle works on every page and persists across visits.
- [ ] Contact form saves to the `inquiries` table.
- [ ] Staff can sign in; a cashier can complete a POS sale with split payment and print a receipt.
- [ ] A sale reduces stock immediately and the change is visible on the public Products page.
- [ ] Dashboard shows today's sales, best sellers and low-stock items.
- [ ] Public chatbot answers FAQ questions via Gemini and hands off to Messenger/Contact when unsure.
- [ ] Site is fully usable on a 360px-wide phone screen.
- [ ] No secrets in the repository; `.env.example` documents every variable.

### Product metrics (pilot)

| Metric | Target |
|--------|--------|
| Time to complete a POS sale | < 60 seconds |
| Stock accuracy (system vs physical count) | ≥ 98% |
| Chatbot questions answered without hand-off | ≥ 70% |
| Repair jobs with status updated on time | ≥ 90% |
| Owner checks dashboard | Daily |

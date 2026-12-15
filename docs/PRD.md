# MSMease — Product Requirements Document (PRD)

> **A public shop website and a simple sales and inventory system for MSMEs, with role-based access and two AI chatbots.**

| | |
|---|---|
| **Product** | MSMease (school prototype) |
| **Pilot client** | JVTEL Enterprise — gadget retail & repair since 2000 (established 2005), 2nd Floor, Marymart Mall, Valeria St., Iloilo City |
| **Project type** | Web Development Final Project |
| **Stack** | HTML5 · CSS3 · Vanilla JavaScript · PHP 8 · PostgreSQL (Supabase) · Google Gemini |
| **Branch** | `school-prototype` |
| **Document status** | v1.2 — school prototype scope |
| **Last updated** | 2026-11-23 |

---

## Table of contents

1. [Overview](#1-overview)
2. [Problem statement](#2-problem-statement)
3. [Goals and non-goals](#3-goals-and-non-goals)
4. [Users and roles](#4-users-and-roles)
5. [User stories](#5-user-stories)
6. [Scope](#6-scope)
7. [Functional requirements](#7-functional-requirements)
8. [Business rules](#8-business-rules)
9. [Key user flows](#9-key-user-flows)
10. [AI requirements (Gemini)](#10-ai-requirements-gemini)
11. [Non-functional requirements](#11-non-functional-requirements)
12. [System architecture](#12-system-architecture)
13. [Data model](#13-data-model)
14. [API endpoints](#14-api-endpoints)
15. [Open items and information needed from JVTEL](#15-open-items-and-information-needed-from-jvtel)
16. [Success metrics and acceptance criteria](#16-success-metrics-and-acceptance-criteria)
17. [Known limitations and future work](#17-known-limitations-and-future-work)
18. [Glossary](#18-glossary)

---

## 1. Overview

MSMease is a small business system for micro, small and medium enterprises (MSMEs). It has **two parts on one shared database**:

1. **Public website** for customers — product catalog, services, warranty checker, testimonials, FAQ and an AI chatbot.
2. **Staff system** — sign-in, POS, receipts, inventory, customers, warranty claims, dashboard, a read-only staff directory, settings and an AI assistant. Staff account creation and access changes are deferred to a future implementation.

A product added in the inventory appears on the public website automatically, so nothing is entered twice. Every table has a `business_id`, so the same app could serve other MSMEs after the JVTEL pilot.

## 2. Problem statement

- JVTEL Enterprise has an active Facebook page (~9.9K followers, 557 posts, 100% recommend) but **no official website**. Customers cannot browse products, see prices or check their warranty outside Messenger.
- Sales and stock are recorded manually (handwritten records and spreadsheets), which makes it hard to know current stock levels and what sold today. JVTEL asked for stock to be tracked for gadgets only.
- Customers ask about availability, prices, specifications and services through Facebook, and each question needs a manual reply.
- The owner has no single dashboard showing today's sales and low stock.

## 3. Goals and non-goals

### Goals

| # | Goal |
|---|------|
| G1 | Give JVTEL a professional public website covering all required pages of the final project. |
| G2 | Provide a working core: inventory, POS, receipts and a dashboard that update immediately. |
| G3 | Keep website catalog and inventory in sync from one database. |
| G4 | Enforce role-based access so each staff member sees only what they need. |
| G5 | Add AI (Google Gemini) as a public chatbot and a role-aware staff assistant, using one simple RAG design. |
| G6 | Keep the stack simple: HTML5, CSS3, vanilla JS, PHP and PostgreSQL — no frameworks or build tools. |

### Non-goals (for this project)

- Native mobile apps (the site is responsive instead).
- Online payments / checkout for website visitors (catalog is browse-only; buying happens in-store or via Messenger).
- Full BIR certification of receipts (format must be confirmed with an accountant before going live).
- Staff account management (creating accounts, changing roles or status, resetting passwords) — deferred, see §17.

## 4. Users and roles

| Role | Who | Main needs | Access |
|------|-----|-----------|--------|
| **Visitor** | Public customers | Browse products/services, check warranty, ask questions | Public website only |
| **Owner** | Business owner | Full overview, settings and staff directory | Everything |
| **Manager** | Store supervisor | Run daily operations | Dashboard, sales, inventory, customers, warranty |
| **Cashier** | Front-desk staff | POS checkout, receipts, customer lookup | Sales, customers, stock view (no cost), warranty view |
| **Technician** | Repair staff | Parts stock, customer lookup, warranty claims | Parts inventory, customers (view), warranty |
| **Bookkeeper** | Accountant / bookkeeper | Daily sales overview | Dashboard |

### Permissions matrix (defaults)

`✓` = allowed, `—` = not allowed. The server checks every request; the staff menu hides what a role cannot open. The source of truth is `Auth::defaultFeaturePermissions()` in `src/Auth.php`. The owner can switch modules off (`settings.modules`) and override a role's defaults (`role_permissions`).

| Feature | Owner | Manager | Cashier | Technician | Bookkeeper |
|---|---|---|---|---|---|
| Dashboard | ✓ | ✓ | — | — | ✓ |
| POS and receipts | ✓ | ✓ | ✓ | — | — |
| Inventory — view | ✓ (with cost) | ✓ (with cost) | ✓ (no cost) | Parts only (no cost) | — |
| Inventory — add, edit, adjust stock | ✓ | ✓ | — | — | — |
| Customers — view | ✓ | ✓ | ✓ | ✓ | — |
| Customers — add | ✓ | ✓ | ✓ | — | — |
| Customers — edit | ✓ | ✓ | — | — | — |
| Warranty — view | ✓ | ✓ | ✓ | ✓ | — |
| Warranty — file claims | ✓ | ✓ | — | ✓ | — |
| Warranty — approve / deny claims | ✓ | ✓ | — | — | — |
| Warranty — mark repaired / closed | ✓ | ✓ | — | Own repairs only | — |
| Staff directory (read-only) | ✓ | — | — | — | — |
| Settings | ✓ | — | — | — | — |
| Staff assistant — stock counts | ✓ | ✓ | ✓ | — | — |
| Staff assistant — today's sales | ✓ | ✓ | — | — | — |

## 5. User stories

| As a… | I want to… | So that… | Requirement |
|---|---|---|---|
| Visitor | search and filter the products by brand, category, condition, price and availability | I can see what JVTEL has before visiting | PW-03, PW-09 |
| Visitor | check my warranty with my IMEI or my receipt number | I know whether my device is still covered | PW-11 |
| Visitor | see repair starting prices and how a repair works | I know what to expect before I bring my phone in | PW-04 |
| Visitor | ask the chatbot a question at any hour | I don't have to wait for a Messenger reply | AI-01 – AI-05 |
| Cashier | add items, apply a discount and split payment between cash and GCash | I can finish a sale quickly | SL-01, SL-02 |
| Cashier | print a numbered receipt and record the device's IMEI | the customer can claim warranty later | SL-03, CW-01 |
| Manager | add products, publish them and adjust stock with a reason | the website and stock count stay correct | IN-01 – IN-05 |
| Manager | approve or deny warranty claims | the shop decides fairly and has a record | CW-02 |
| Technician | see parts stock and update claims for my own repairs | I can do my job without seeing sales data | §4 |
| Owner | see today's sales and low stock on one screen | I can run the shop at a glance | DB-01 – DB-03 |
| Owner | update the shop's details, social links and tax settings | the website shows correct information | ST-01 – ST-03 |
| Owner | know who changed prices, stock or claims | mistakes and misuse can be traced | US-03 |

## 6. Scope

| Area | Included |
|------|----------|
| Public website | Home, About, Products, Services, Contact, Testimonials, Warranty, FAQ, search and filters, light/dark mode, public chatbot |
| Staff system | Login, Dashboard, POS, Receipt, Inventory, Customers, Warranty, Staff directory, Settings, staff assistant |

## 7. Functional requirements

> Priority: **H** = High, **M** = Medium, **L** = Low.
> Status: **Done** = built and checked; **Partial** = built, but something is still missing (noted); **Deferred** = planned for after the prototype.

### 7.1 Public website

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| PW-01 | **Home** — hero banner, featured products, services overview, hours, call to action | H | Done |
| PW-02 | **About** — history (since 2000, established 2005), mission, vision, brands, products and services, location with map link | H | Done |
| PW-03 | **Products** — live catalog from inventory with photos, prices and availability (gadgets show in/out of stock; untracked products show as available in store) | H | Done |
| PW-04 | **Services** — services, the repair starting-price list (from the `repair_services` setting) and how the repair process works | H | Partial — typical turnaround times are waiting on JVTEL |
| PW-05 | **Contact** — phone numbers, email, Messenger link, address and hours | H | Partial — the owner can save the Messenger link in Settings; JVTEL has not confirmed it yet, so the site links to the Contact page |
| PW-06 | **Testimonials** — approved customer reviews | H | Done — reviews come from the database, so un-approving one removes it |
| PW-07 | **Warranty & guarantee** — JVTEL's policy by product type and condition, brand service centers, claim requirements | H | Done |
| PW-08 | **FAQ** — searchable FAQ plus AI chatbot | H | Done |
| PW-09 | **Search & filtering** — keyword search; filter by brand, category, condition, price range, availability; sort and pages | H | Done |
| PW-10 | **Light/dark mode** toggle that remembers the visitor's choice (`localStorage`) | H | Done |
| PW-11 | **Warranty checker** — enter IMEI/serial number or receipt number to see coverage | M | Done |

### 7.2 Sales

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| SL-01 | POS checkout: product search, multiple items, discounts; usable on tablet/phone | H | Done |
| SL-02 | Split payments across cash and GCash (the methods JVTEL accepts; Maya, card and bank stay off in Settings) | H | Done |
| SL-03 | Auto-numbered, printable receipts (save as PDF via browser print). Staff can record optional IMEIs or serial numbers for eligible covered units. | H | Done |

### 7.3 Inventory

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| IN-01 | Every sale and stock adjustment writes a `stock_movements` row | H | Done |
| IN-02 | Low-stock alerts based on per-item reorder point, for tracked products only | H | Done |
| IN-03 | Product variants (storage, color, condition: brand-new or pre-owned); customers can filter by condition | H | Done |
| IN-04 | "Publish" flag syncs items to the public Products page | H | Done |
| IN-05 | Stock is counted only for gadgets (`track_stock`); other products are sold and listed without a stock count | H | Done |

### 7.4 Dashboard

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| DB-01 | Today's sales total and transaction count (shop's local day) | H | Done |
| DB-02 | Low-stock / out-of-stock widgets | H | Done |
| DB-03 | Mobile-readable layout | H | Done |

### 7.5 Customers and warranty

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| CW-01 | Warranty records start automatically from the sale date for products with warranty days. `warranty_days` is the period JVTEL itself handles; brand-new items also note the 1-year manufacturer warranty at the brand's service center | H | Done |
| CW-02 | Warranty claims filed by staff; owners and managers approve or deny; claims on expired warranties are refused | H | Done |
| CW-03 | Customer profiles with purchase and warranty history | M | Done |
| CW-04 | Staff notes and tags on customers | L | Done |

### 7.6 Users and roles

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| US-01 | Secure login per staff member (PHP session, `password_hash`) with a password visibility toggle | H | Done |
| US-02 | Role-based access: Owner, Manager, Cashier, Technician, Bookkeeper | H | Done |
| US-03 | Important actions (price changes, stock adjustments, sales, customer, warranty and settings changes) are recorded in the `audit_log` table with old and new values | H | Done |
| US-04 | Owner can view a read-only staff directory with role, account status and sign-in details. Account creation, access changes, deactivation and password reset are deferred to a future implementation. | M | Done (read-only); management Deferred |
| US-05 | Auto sign-out after inactivity (`SESSION_LIFETIME`, default 30 minutes), enforced by the server and by an idle timer on staff pages | L | Done |

### 7.7 Settings

| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| ST-01 | Business profile: name, tagline, address, phone, email, hours, Messenger and Facebook links | H | Done |
| ST-02 | Appearance: light/dark mode saved per staff account in the current browser | H | Done |
| ST-03 | Checkout tax: VAT on/off and rate | H | Done |

## 8. Business rules

These rules are enforced by the API; the screens follow them so staff get early feedback.

| Area | Rule |
|---|---|
| Money | All amounts have at most two decimals and are calculated in whole centavos. Prices are from ₱0.00 to ₱999,999,999.99. The product form and checkout use the same rule (`src/Money.php`). |
| Sale totals | The server recalculates every price from the database; it never trusts totals sent by the browser. Payments must add up exactly to the total. |
| Discount | One discount per sale, from zero up to the subtotal. It is shared across the lines by their value; rounding leftovers go to the most expensive line, so no line total can be negative. |
| Tax | When tax is turned on in Settings, it is `rate %` of (subtotal − discount), rounded to the nearest centavo. |
| Quantity | Each sale line is a whole number from 1 to 9,999. Tracked products cannot sell more than their stock. |
| Stock | Only products with `track_stock` (gadgets) have a stock count. Stock never goes below zero. Every change writes a `stock_movements` row; editing a product never changes stock. |
| Concurrency | Checkout locks the product rows (in ID order) so two cashiers cannot sell the last unit twice. |
| Receipt numbers | Prefix from Settings plus a six-digit counter (e.g. `OR-000001`), assigned inside the sale transaction. |
| Warranty period | A product with `warranty_days = N` is covered from the sale date through day N, inclusive (a 7-day warranty bought on Nov 1 ends on Nov 7). JVTEL policy: brand-new gadgets 7 days (replacement) plus the brand's 1-year warranty at its service center; pre-owned gadgets 60 days; other accessories 7 days; cases and tempered glass 0. |
| Warranty claims | Filed against an existing, unexpired warranty. Status moves `new → approved/denied → repaired → closed`. Approve/deny needs an owner or manager; denied, repaired and closed need a resolution note. |
| Public lookup | IMEI/serial or receipt number, case-insensitive. Limited to 20 lookups per browser session every 10 minutes. Shows coverage and dates only. |
| Sessions | Staff are signed out after `SESSION_LIFETIME` seconds (default 1800) with no activity. |
| Chatbot | Public chat: 20 messages per session every 10 minutes by default. It only sees public facts. |

## 9. Key user flows

### 9.1 Publish a product and sell it

1. A manager opens **Inventory**, adds the product with its price, category, condition and warranty days, ticks **Published** and enters the opening stock.
2. The product appears on the public **Products** page with its price and "In stock".
3. A cashier opens **POS**, searches for the product, adds it to the cart, records the IMEI (optional), and enters the cash and GCash amounts.
4. **Complete sale** saves the sale, payments, stock movement, warranty and audit record in one transaction, then opens the **Receipt**.
5. Stock drops immediately; when it reaches zero the public page shows "Out of stock" and the dashboard lists it.

### 9.2 Check a warranty and file a claim

1. A customer opens **Warranty** on the website, chooses **IMEI or serial number** or **Receipt number**, and checks coverage.
2. If covered, the customer brings the device and receipt to the shop.
3. Staff open **Warranty** in the staff system, search the record and **File claim** with the issue.
4. A manager approves or denies it; later it is marked repaired and closed with a resolution note. Each step is in the audit log.

### 9.3 Owner's daily check

1. The owner signs in and lands on the **Dashboard**: today's sales total, number of sales, low-stock and out-of-stock items.
2. The owner can ask the staff assistant, for example "How many iPhone 13 are left?" or "What are today's sales?".

## 10. AI requirements (Gemini)

MSMease uses the **Google Gemini API** (`generateContent` REST endpoint) called **only from PHP**. The API key lives in `.env` and is never sent to the browser.

Both bots use the same simple RAG in `src/SimpleRag.php`: find the database facts that share the most words with the question, put them in the prompt, and let Gemini answer from those facts only. See [How the chatbot works](AI_ARCHITECTURE.md).

### 10.1 Public chatbot

| ID | Requirement | Status |
|----|-------------|--------|
| AI-01 | Floating chat widget on every public page (inline on the FAQ page). | Done |
| AI-02 | Answers **only** from shop details, published FAQs, service categories, repair prices and published products (name, price, warranty, in stock / out of stock). | Done |
| AI-03 | Never reveals cost prices, stock counts or any internal data; those are never put into its prompt. | Done |
| AI-04 | When it cannot answer, it hands over to Messenger or the Contact page with a link. | Done |
| AI-05 | Rate-limited per session (20 messages / 10 min by default) to protect the API quota. | Done |

### 10.2 Staff assistant

| ID | Requirement | Status |
|----|-------------|--------|
| AI-10 | Floating chat on admin pages for signed-in staff. | Done |
| AI-11 | Answers stock and product questions ("How many iPhone 15 in stock?") from database facts. | Done |
| AI-12 | **Role-aware**: owners, managers and cashiers get stock counts; only owners and managers get today's sales. The user's current permissions must also allow it (inventory view for stock, dashboard view for sales). Cost prices are never included. | Done |
| AI-13 | Read-only: the assistant never changes data. | Done |

### 10.3 Prompt design

- A fixed instruction tells Gemini to answer only from the given facts, keep answers short, and say it doesn't know rather than invent prices or policies.
- Each question is answered on its own; there is no conversation history.
- If Gemini is unavailable or no key is set, the bot shows the best matching fact instead.
- Model and generation settings (`GEMINI_MODEL`, temperature, max tokens) are configurable via `.env`.

## 11. Non-functional requirements

| Area | Requirement |
|------|-------------|
| **Responsive** | Mobile-first CSS (Flexbox/Grid); usable from 360px wide. POS and dashboard work on phones/tablets; wide tables scroll inside their own wrapper. |
| **Theming** | Light/dark mode via CSS custom properties and a `data-theme` attribute; choice saved in `localStorage` (per staff account on staff pages). |
| **Security** | PDO prepared statements only; `password_hash`/`password_verify` with constant-time handling of unknown emails; session regeneration on login; strict session mode and HTTPS-only cookies in production; CSRF token on state-changing requests; role check in every API endpoint; output escaped in the browser (`textContent`, not `innerHTML`, for user data); `.env` and `src/` outside the web root. |
| **Privacy** | Customer phone/email visible only to staff roles; chatbot facts never include customers' personal data. |
| **Performance** | Public pages load in < 3s on 4G; API responses < 500ms for typical queries; indexed foreign keys; photos served as compressed WebP. |
| **Accessibility** | Semantic HTML5, alt text, labels on all inputs, keyboard-navigable, visible focus, WCAG AA contrast in both themes. |
| **Browser support** | Latest Chrome, Edge, Firefox, Safari (desktop and mobile). |
| **Maintainability** | No frameworks; one CSS file per area; one JS module per page; small reusable PHP helpers in `src/`; code follows the [coding guide](tasks/CODING_GUIDE.md). |
| **Data integrity** | Stock changes and sales are written inside DB transactions. |

## 12. System architecture

```
┌─────────────────────────────┐        fetch (JSON)        ┌──────────────────────────────┐
│  Browser                    │ ─────────────────────────▶ │  PHP API  (public/api/*.php) │
│  HTML5 + CSS3 + vanilla JS  │ ◀───────────────────────── │  src/ helpers: Env, Database,│
│  public/*.html, admin/*.html│                            │  Auth, Response, Money,      │
└─────────────────────────────┘                            │  SimpleRag, Gemini           │
                                                           └──────────────┬───────────────┘
                                                                          │
                                                  ┌───────────────────────┴──────────┐
                                                  ▼ PDO (pgsql, SSL)                 ▼ cURL
                                       ┌──────────────────────┐         ┌──────────────────────┐
                                       │ Supabase PostgreSQL  │         │ Google Gemini API    │
                                       │ (all business data)  │         │ (chatbot, assistant) │
                                       └──────────────────────┘         └──────────────────────┘
```

| Layer | Technology | Notes |
|-------|-----------|-------|
| Markup | HTML5 | Static pages, semantic elements |
| Styling | CSS3 | Custom properties for theming; no CSS framework |
| Client logic | Vanilla JavaScript (ES modules) | `fetch` wrapper in `assets/js/api.js`; the staff pages share one shell (`admin/shell.js`, `admin/workspace.js`) that stays mounted between pages |
| Server | PHP 8.1+ | No framework, no Composer; JSON endpoints |
| Database | PostgreSQL on Supabase | Accessed via PDO `pgsql` |
| AI | Google Gemini API | Called from PHP via cURL |
| Auth | PHP sessions | `users` table with hashed passwords and roles |

## 13. Data model

All tables carry `business_id` (multi-tenant) plus `created_at` / `updated_at`. Full DDL is in [`database/schema.sql`](../database/schema.sql) and [`database/migrations/`](../database/migrations/).

| Table | Purpose | Key columns |
|-------|---------|-------------|
| `businesses` | Tenant / shop profile | name, tagline, address, phone, email, messenger_url, facebook_url, hours, vat_registered |
| `users` | Staff sign-in identities and directory records | name, email, password_hash, role, is_active, last_login_at |
| `categories` | Product / service categories | name, type (product, part, service) |
| `products` | Catalog items and parts | sku, barcode, name, brand, category_id, variant, cost_price, selling_price, stock_qty, reorder_point, track_stock, is_published, warranty_days, image_url |
| `stock_movements` | Every stock change | product_id, qty_change, reason, reference_id, user_id |
| `customers` | Customer profiles | name, phone, email, notes, tags |
| `sales` | Sale header / receipt | receipt_no, customer_id, cashier_id, subtotal, discount, tax, total, status |
| `sale_items` | Lines on a sale | sale_id, product_id, qty, unit_price, unit_cost, discount, line_total |
| `payments` | Split payments | sale_id, method (cash and gcash in use; the enum also has maya, card, bank), amount, reference |
| `warranties` | Warranty coverage | source_type, source_id, receipt_no, serial_or_imei, coverage, starts_on, ends_on (last covered day) |
| `warranty_claims` | Claims against a warranty | claim_no, warranty_id, repair_job_id, issue, status, resolution |
| `testimonials` | Reviews for the website | customer_name, rating, message, is_approved |
| `faqs` | FAQ entries (also chatbot facts) | question, answer, sort_order, is_published |
| `settings` | Key/value business settings | key, value (JSONB): `payment_methods`, `receipt`, `checkout`, `repair_services` (repair starting prices), `modules` |
| `role_permissions` | Optional per-role overrides of the default permissions | role, feature, can_view, can_create, can_edit, can_delete |
| `audit_log` | Who did what | user_id, action, entity, entity_id, old_value, new_value |

The database also contains tables from the original commission that this prototype does not use (for example repair jobs, accounting and bank reconciliation); older repair warranties remain readable through the warranty lookup.

## 14. API endpoints

All endpoints live in `public/api/`, return JSON `{ "ok": bool, "data": …, "error": … }`, and check the session and role before doing anything. Parameters, limits and default role access are in the [API reference](API.md).

| Endpoint | Methods | Access | Purpose |
|----------|---------|--------|---------|
| `auth/login.php`, `auth/logout.php`, `auth/me.php` | POST / POST / GET | Public / Signed in | Sign in, sign out, current user with permissions and idle sign-out time |
| `site.php` | GET | Public | Store details, published FAQs, service categories, repair starting prices |
| `products.php` | GET | Public | Published catalog with search, filters, sorting and pages (no cost or quantities) |
| `testimonials.php` | GET | Public | Approved reviews |
| `warranty.php` | GET, POST, PUT | Public lookup (rate-limited); staff search and claims (approve/deny: Owner, Manager) | Warranty checker and claims |
| `inventory.php` | GET, POST, PUT | Owner, Manager; Cashier view; Technician parts view | Products, stock adjustments, movements, low stock |
| `sales.php` | GET, POST | Owner, Manager, Cashier | POS product list, checkout, receipts |
| `customers.php` | GET, POST, PUT | Owner, Manager, Cashier, Technician (view) | Customer profiles and history |
| `dashboard.php` | GET | Owner, Manager, Bookkeeper | Today's sales and low stock |
| `users.php` | GET | Owner | Read-only staff directory |
| `settings.php` | GET, PUT | Owner | Business settings |
| `ai/chatbot.php` | POST | Public | Public chatbot |
| `ai/assistant.php` | POST | Signed in | Staff assistant |

## 15. Open items and information needed from JVTEL

- [ ] Customer reviews with photos and permission to use them (six real 5-star reviews from Facebook and Google were received on 2026-11-22 and added by migration 010; photos are still pending)
- [x] Warranty and guarantee details and accepted payment types (received 2026-11-12; see below)
- [ ] FAQ content: common customer questions and answers (the seeded FAQs come from JVTEL's warranty, product and price information; JVTEL's own list is still pending)
- [x] Inventory list received as a reference workbook dated 2026-11-08; importing its rows into the app requires review with Julia D. Zacal and Carlos John C. Aristoki. The workbook contains device identifiers, so share it only with approval.
- [x] Repair starting prices (received)
- [ ] Typical repair turnaround times
- [x] How they currently record sales and stock (manual: handwritten records and spreadsheets)
- [ ] VAT-registered or non-VAT (affects receipt tax)
- [ ] Logo and official store photos (brand colors received: blue, green and white)
- [ ] Confirm staff roles (owner, cashier, technician) before any future staff account-management implementation
- [x] Add the supplied Messenger and Facebook links to the JVTEL business profile and public Contact page
- [ ] **Compliance:** BIR-compliant receipt format to be confirmed with an accountant before going live

### Known business details (from verification report)

| | |
|---|---|
| Address | 2nd Floor, Marymart Mall, Valeria Street, Iloilo City Proper, Iloilo City |
| Hours | Mon–Sun 9:00 AM – 6:00 PM (repair techs from 10:00 AM) |
| Contact | 0916-563-8486 / 0930-849-3100 · jvtelenterprise062426@gmail.com · Messenger: JVTEL enterprise |
| History | Operating since 2000, officially established 2005; locally owned |
| Brands | Apple, Samsung, OPPO, vivo, realme, Huawei, Xiaomi/Redmi, Infinix, TECNO, itel, Nubia, Honor and others |
| Products | Brand-new and pre-owned smartphones and gadgets; mobile accessories; CCTV and security equipment; storage devices; computer and gadget upgrades; other electronics |
| Services | Gadget repair and troubleshooting; device assessment and diagnosis; pre-owned iPhone repair assistance; customer support and product assistance |
| Warranty | Cases and tempered glass: none. Other accessories and other products: 1 week. Brand-new gadgets: 1-week replacement at JVTEL plus 1-year manufacturer warranty at the brand's service center. Pre-owned gadgets: 2 months, handled by JVTEL |
| Payments | Cash and GCash |
| Colors | Blue, green and white |

The full client information, including the service-center list and the repair price list, is in [reference/JVTEL_BUSINESS_INFO.md](reference/JVTEL_BUSINESS_INFO.md).

## 16. Success metrics and acceptance criteria

### Final project acceptance

- [x] All required pages exist and work: Home, About, Products, Services, Contact.
- [x] Added pages: Testimonials, Warranty & Guarantee, FAQ (with AI chatbot).
- [x] Search and filtering work on the Products page.
- [x] Light/dark mode toggle works on every page and persists across visits (public pages share one choice; each staff account keeps its own).
- [x] The owner can sign in and view the staff directory; a cashier account provisioned for testing can complete a POS sale with split payment without receiving owner-level access.
- [x] A sale reduces stock immediately and the change is visible on the public Products page.
- [x] Dashboard shows today's sales and low-stock and out-of-stock items.
- [ ] Public chatbot answers shop questions via Gemini and hands off to Messenger/Contact when unsure. *(Checked live on 2026-11-12 and the widgets re-checked on 2026-11-22; tick after the final demo check with the production Gemini key.)*
- [ ] Site is fully usable on a 360px-wide phone screen. *(The POS and warranty tables were fixed on 2026-11-22; tick after Aisha Jannah F. Ayo's final screen review.)*
- [x] No secrets in the repository; `.env.example` documents every variable (`APP_NAME`, `APP_URL` and the `SUPABASE_*` keys are reserved for later).

### Product metrics (pilot)

| Metric | Target |
|--------|--------|
| Time to complete a POS sale | < 60 seconds |
| Stock accuracy (system vs physical count) | ≥ 98% |
| Chatbot questions answered without hand-off | ≥ 70% |
| Owner checks dashboard | Daily |

## 17. Known limitations and future work

### Deferred features

| Feature | Why it is deferred |
|---|---|
| Staff account management (create, edit, deactivate, change role, reset password) | Agreed prototype scope; the directory is read-only. Until then, change the seeded owner password directly in the database before any demo outside the team. |
| Repair status tracker for customers (Outline "bonus") | Not in the prototype scope; repair jobs exist in the database from the original commission. |
| Typical repair turnaround times on Services | Waiting on JVTEL. |
| Stored contact form | The Contact page opens the visitor's email app (`mailto:`), so nothing is stored on the server. |
| Product photo uploads | Products use an image URL; Supabase Storage is reserved for later. |
| Posting sales to accounting journals | Accounting tables exist from the original commission but are not used by the prototype. |

### Prototype shortcuts

- Rate limits for the chatbot and the public warranty checker are kept per browser session, so clearing cookies resets them. A database-backed limit (`ai_audit_events.client_hash`) is a future improvement.
- Device identifiers (IMEI/serial) are optional at checkout, and the same identifier is not blocked across different sales. Enforcing one identifier per serialized unit (`product_units`) needs a schema decision.
- Warranties saved before 2026-11-23 ended one day later than their warranty days; the database was not rewritten.
- Receipts are not BIR-certified.

## 18. Glossary

| Term | Meaning |
|---|---|
| **MSME** | Micro, small and medium enterprise |
| **POS** | Point of sale — the screen used to record a sale |
| **SKU** | Stock keeping unit — the shop's own product code |
| **IMEI** | The 15-digit number that identifies a phone (dial `*#06#` to see it) |
| **Tracked product** | A product whose stock is counted (`track_stock`); JVTEL tracks gadgets only |
| **Reorder point** | The stock level at which a tracked product counts as low stock |
| **Published** | A product shown on the public website |
| **Split payment** | One sale paid with more than one method, for example part cash and part GCash |
| **RAG** | Retrieval-augmented generation — find matching facts first, then let the AI answer from them |
| **CSRF token** | A secret sent with every change so another website cannot act as a signed-in staff member |
| **Audit log** | A record of who changed what and when |
| **Preview mode** | A local-only mode that shows staff screens with sample data and no database |

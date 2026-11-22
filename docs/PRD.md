# MSMease — Product Requirements Document (PRD)

> **A public shop website and a simple sales and inventory system for MSMEs, with role-based access and two AI chatbots.**

| | |
|---|---|
| **Product** | MSMease (school prototype) |
| **Pilot client** | JVTEL Enterprise — gadget retail & repair since 2000 (established 2005), 2nd Floor, Marymart Mall, Valeria St., Iloilo City |
| **Project type** | Web Development Final Project |
| **Stack** | HTML5 · CSS3 · Vanilla JavaScript · PHP 8 · PostgreSQL (Supabase) · Google Gemini |
| **Document status** | v1.1 — school prototype scope |
| **Last updated** | 2026-11-12 |

---

## Table of contents

1. [Overview](#1-overview)
2. [Problem statement](#2-problem-statement)
3. [Goals and non-goals](#3-goals-and-non-goals)
4. [Users and roles](#4-users-and-roles)
5. [Scope](#5-scope)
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

## 4. Users and roles

| Role | Who | Main needs | Access |
|------|-----|-----------|--------|
| **Visitor** | Public customers | Browse products/services, check warranty, ask questions | Public website only |
| **Owner** | Business owner | Full overview, settings and staff directory | Everything |
| **Manager** | Store supervisor | Run daily operations | Dashboard, sales, inventory, customers, warranty |
| **Cashier** | Front-desk staff | POS checkout, receipts, customer lookup | Sales, customers, stock view (no cost), warranty view |
| **Technician** | Repair staff | Parts stock, customer lookup, warranty claims | Parts inventory, customers (view), warranty |
| **Bookkeeper** | Accountant / bookkeeper | Daily sales overview | Dashboard |

## 5. Scope

| Area | Included |
|------|----------|
| Public website | Home, About, Products, Services, Contact, Testimonials, Warranty, FAQ, search and filters, light/dark mode, public chatbot |
| Staff system | Login, Dashboard, POS, Receipt, Inventory, Customers, Warranty, Staff directory, Settings, staff assistant |

> Priority: **H** = High, **M** = Medium, **L** = Low.

## 6. Functional requirements

### 6.1 Public website

| ID | Requirement | Priority |
|----|-------------|----------|
| PW-01 | **Home** — hero banner, featured products, services overview, hours, call to action | H |
| PW-02 | **About** — history (since 2000, established 2005), mission, vision, brands, products and services, location with map link | H |
| PW-03 | **Products** — live catalog from inventory with photos, prices and availability (gadgets show in/out of stock; untracked products show as available in store) | H |
| PW-04 | **Services** — services, the repair starting-price list (from the `repair_services` setting) and how the repair process works | H |
| PW-05 | **Contact** — phone numbers, email, Messenger link, address and hours | H |
| PW-06 | **Testimonials** — approved customer reviews | H |
| PW-07 | **Warranty & guarantee** — JVTEL's policy by product type and condition, brand service centers, claim requirements (see §12) | H |
| PW-08 | **FAQ** — searchable FAQ plus AI chatbot | H |
| PW-09 | **Search & filtering** — keyword search; filter by brand, category, price range, availability | H |
| PW-10 | **Light/dark mode** toggle that remembers the visitor's choice (`localStorage`) | H |
| PW-11 | **Warranty checker** — enter IMEI or receipt number to see coverage | M |

### 6.2 Sales

| ID | Requirement | Priority |
|----|-------------|----------|
| SL-01 | POS checkout: product search, multiple items, discounts; usable on tablet/phone | H |
| SL-02 | Split payments across cash and GCash (the methods JVTEL accepts; Maya, card and bank stay off in Settings) | H |
| SL-03 | Auto-numbered, printable receipts (save as PDF via browser print). Staff can record optional IMEIs or serial numbers for eligible covered units. | H |

### 6.3 Inventory

| ID | Requirement | Priority |
|----|-------------|----------|
| IN-01 | Every sale and stock adjustment writes a `stock_movements` row | H |
| IN-02 | Low-stock alerts based on per-item reorder point, for tracked products only | H |
| IN-03 | Product variants (storage, color, condition: brand-new or pre-owned) | H |
| IN-05 | Stock is counted only for gadgets (`track_stock`); other products are sold and listed without a stock count | H |
| IN-04 | "Publish" flag syncs items to the public Products page | H |

### 6.4 Dashboard

| ID | Requirement | Priority |
|----|-------------|----------|
| DB-01 | Today's sales total and transaction count | H |
| DB-02 | Low-stock / out-of-stock widgets | H |
| DB-03 | Mobile-readable layout | H |

### 6.5 Customers and warranty

| ID | Requirement | Priority |
|----|-------------|----------|
| CW-01 | Warranty records start automatically from the sale date for products with warranty days. `warranty_days` is the period JVTEL itself handles; brand-new items also note the 1-year manufacturer warranty at the brand's service center | H |
| CW-02 | Warranty claims filed by staff; owners and managers approve or deny | H |
| CW-03 | Customer profiles with purchase and warranty history | M |
| CW-04 | Staff notes and tags on customers | L |

### 6.6 Users and roles

| ID | Requirement | Priority |
|----|-------------|----------|
| US-01 | Secure login per staff member (PHP session, `password_hash`) with a password visibility toggle | H |
| US-02 | Role-based access: Owner, Manager, Cashier, Technician, Bookkeeper | H |
| US-03 | Important actions (price changes, stock adjustments, sales, customer and warranty changes) are recorded in the `audit_log` table | H |
| US-04 | Owner can view a read-only staff directory with role, account status and sign-in details. Account creation, access changes, deactivation and password reset are deferred to a future implementation. | M |
| US-05 | Auto sign-out after inactivity | L |

### 6.7 Settings

| ID | Requirement | Priority |
|----|-------------|----------|
| ST-01 | Business profile: name, tagline, address, phone, email, hours | H |
| ST-02 | Appearance: light/dark mode saved per staff account in the current browser | H |
| ST-03 | Checkout tax: VAT on/off and rate | H |

## 7. AI requirements (Gemini)

MSMease uses the **Google Gemini API** (`generateContent` REST endpoint) called **only from PHP**. The API key lives in `.env` and is never sent to the browser.

Both bots use the same simple RAG in `src/SimpleRag.php`: find the database facts that share the most words with the question, put them in the prompt, and let Gemini answer from those facts only. See [How the chatbot works](AI_ARCHITECTURE.md).

### 7.1 Public chatbot

| ID | Requirement |
|----|-------------|
| AI-01 | Floating chat widget on every public page. |
| AI-02 | Answers **only** from shop details, published FAQs, service categories and published products (name, price, warranty, in stock / out of stock). |
| AI-03 | Never reveals cost prices, stock counts or any internal data; those are never put into its prompt. |
| AI-04 | When it cannot answer, it hands over to Messenger or the Contact page with a link. |
| AI-05 | Rate-limited per session (20 messages / 10 min by default) to protect the API quota. |

### 7.2 Staff assistant

| ID | Requirement |
|----|-------------|
| AI-10 | Floating chat on admin pages for signed-in staff. |
| AI-11 | Answers stock and product questions ("How many iPhone 15 in stock?") from database facts. |
| AI-12 | **Role-aware**: owners, managers and cashiers get stock counts; only owners and managers get today's sales. Cost prices are never included. |
| AI-13 | Read-only: the assistant never changes data. |

### 7.3 Prompt design

- A fixed instruction tells Gemini to answer only from the given facts, keep answers short, and say it doesn't know rather than invent prices or policies.
- Each question is answered on its own; there is no conversation history.
- If Gemini is unavailable or no key is set, the bot shows the best matching fact instead.
- Model and generation settings (`GEMINI_MODEL`, temperature, max tokens) are configurable via `.env`.

## 8. Non-functional requirements

| Area | Requirement |
|------|-------------|
| **Responsive** | Mobile-first CSS (Flexbox/Grid); usable from 360px wide. POS and dashboard work on phones/tablets. |
| **Theming** | Light/dark mode via CSS custom properties and a `data-theme` attribute; choice saved in `localStorage`. |
| **Security** | PDO prepared statements only; `password_hash`/`password_verify`; session regeneration on login; CSRF token on state-changing requests; role check in every API endpoint; output escaped in the browser (`textContent`, not `innerHTML`, for user data); `.env` and `src/` outside the web root. |
| **Privacy** | Customer phone/email visible only to staff roles; chatbot facts never include customers' personal data. |
| **Performance** | Public pages load in < 3s on 4G; API responses < 500ms for typical queries; indexed foreign keys. |
| **Accessibility** | Semantic HTML5, alt text, labels on all inputs, keyboard-navigable, WCAG AA contrast in both themes. |
| **Browser support** | Latest Chrome, Edge, Firefox, Safari (desktop and mobile). |
| **Maintainability** | No frameworks; one CSS file per area; one JS module per page; small reusable PHP helpers in `src/`. |
| **Data integrity** | Stock changes and sales are written inside DB transactions. |

## 9. System architecture

```
┌─────────────────────────────┐        fetch (JSON)        ┌──────────────────────────────┐
│  Browser                    │ ─────────────────────────▶ │  PHP API  (public/api/*.php) │
│  HTML5 + CSS3 + vanilla JS  │ ◀───────────────────────── │  src/ helpers: Env, Database,│
│  public/*.html, admin/*.html│                            │  Auth, Response, SimpleRag,  │
└─────────────────────────────┘                            │  Gemini                      │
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
| Client logic | Vanilla JavaScript (ES modules) | `fetch` wrapper in `assets/js/api.js` |
| Server | PHP 8.1+ | No framework, no Composer; JSON endpoints |
| Database | PostgreSQL on Supabase | Accessed via PDO `pgsql` |
| AI | Google Gemini API | Called from PHP via cURL |
| Auth | PHP sessions | `users` table with hashed passwords and roles |

## 10. Data model

All tables carry `business_id` (multi-tenant) plus `created_at` / `updated_at`. Full DDL is in [`database/schema.sql`](../database/schema.sql).

| Table | Purpose | Key columns |
|-------|---------|-------------|
| `businesses` | Tenant / shop profile | name, tagline, address, phone, email, messenger_url, hours, vat_registered |
| `users` | Staff sign-in identities and directory records | name, email, password_hash, role, is_active, last_login_at |
| `categories` | Product / service categories | name, type (product, part, service) |
| `products` | Catalog items and parts | sku, barcode, name, brand, category_id, variant, cost_price, selling_price, stock_qty, reorder_point, track_stock, is_published, warranty_days, image_url |
| `stock_movements` | Every stock change | product_id, qty_change, reason, reference_id, user_id |
| `customers` | Customer profiles | name, phone, email, notes, tags |
| `sales` | Sale header / receipt | receipt_no, customer_id, cashier_id, subtotal, discount, tax, total, status |
| `sale_items` | Lines on a sale | sale_id, product_id, qty, unit_price, discount |
| `payments` | Split payments | sale_id, method (cash and gcash in use; the enum also has maya, card, bank), amount, reference |
| `warranties` | Warranty coverage | source_type, source_id, serial_or_imei, starts_on, ends_on |
| `warranty_claims` | Claims against a warranty | warranty_id, issue, status |
| `testimonials` | Reviews for the website | customer_name, rating, message, is_approved |
| `faqs` | FAQ entries (also chatbot facts) | question, answer, sort_order, is_published |
| `settings` | Key/value business settings | key, value (JSONB): `payment_methods`, `receipt`, `checkout`, `repair_services` (repair starting prices) |
| `audit_log` | Who did what | user_id, action, entity, entity_id, old_value, new_value |

The database also contains tables from the original commission that this prototype does not use; older repair warranties remain readable through the warranty lookup.

## 11. API endpoints

All endpoints live in `public/api/`, return JSON `{ "ok": bool, "data": …, "error": … }`, and check the session and role before doing anything. Parameters and default role access are in the [API reference](API.md).

| Endpoint | Methods | Access | Purpose |
|----------|---------|--------|---------|
| `auth/login.php`, `auth/logout.php`, `auth/me.php` | POST / POST / GET | Public / Signed in | Sign in, sign out, current user with permissions |
| `site.php` | GET | Public | Store details, published FAQs, service categories, repair starting prices |
| `products.php` | GET | Public | Published catalog with search and filters (no cost or quantities) |
| `testimonials.php` | GET | Public | Approved reviews |
| `warranty.php` | GET, POST, PUT | Public lookup; staff search and claims (approve/deny: Owner, Manager) | Warranty checker and claims |
| `inventory.php` | GET, POST, PUT | Owner, Manager; Cashier view; Technician parts view | Products, stock adjustments, movements, low stock |
| `sales.php` | GET, POST | Owner, Manager, Cashier | POS product list, checkout, receipts |
| `customers.php` | GET, POST, PUT | Owner, Manager, Cashier, Technician (view) | Customer profiles and history |
| `dashboard.php` | GET | Owner, Manager, Bookkeeper | Today's sales and low stock |
| `users.php` | GET | Owner | Read-only staff directory |
| `settings.php` | GET, PUT | Owner | Business settings |
| `ai/chatbot.php` | POST | Public | Public chatbot |
| `ai/assistant.php` | POST | Signed in | Staff assistant |

## 12. Open items and information needed from JVTEL

- [ ] Customer reviews and testimonials, with photos and permission to use them (pending from JVTEL)
- [x] Warranty and guarantee details and accepted payment types (received 2026-11-12; see below)
- [ ] FAQ content: common customer questions and answers (the seeded FAQs come from JVTEL's warranty, product and price information; JVTEL's own list is still pending)
- [x] Inventory list received as a reference workbook dated 2026-11-08; importing its rows into the app requires review with Julia and CJ. The workbook contains device identifiers, so share it only with approval.
- [x] Repair starting prices (received)
- [ ] Typical repair turnaround times
- [x] How they currently record sales and stock (manual: handwritten records and spreadsheets)
- [ ] VAT-registered or non-VAT (affects receipt tax)
- [ ] Logo and official store photos (brand colors received: blue, green and white)
- [ ] Confirm staff roles (owner, cashier, technician) before any future staff account-management implementation
- [ ] Confirm the shop's Messenger and Facebook links so the owner can enter them in Business Settings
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

## 13. Success metrics and acceptance criteria

### Final project acceptance

- [x] All required pages exist and work: Home, About, Products, Services, Contact.
- [x] Added pages: Testimonials, Warranty & Guarantee, FAQ (with AI chatbot).
- [x] Search and filtering work on the Products page.
- [ ] Light/dark mode toggle works on every page and persists across visits.
- [x] The owner can sign in and view the staff directory; a cashier account provisioned for testing can complete a POS sale with split payment without receiving owner-level access.
- [x] A sale reduces stock immediately and the change is visible on the public Products page.
- [x] Dashboard shows today's sales and low-stock and out-of-stock items.
- [ ] Public chatbot answers shop questions via Gemini and hands off to Messenger/Contact when unsure.
- [ ] Site is fully usable on a 360px-wide phone screen.
- [ ] No secrets in the repository; `.env.example` documents every variable.

### Product metrics (pilot)

| Metric | Target |
|--------|--------|
| Time to complete a POS sale | < 60 seconds |
| Stock accuracy (system vs physical count) | ≥ 98% |
| Chatbot questions answered without hand-off | ≥ 70% |
| Owner checks dashboard | Daily |

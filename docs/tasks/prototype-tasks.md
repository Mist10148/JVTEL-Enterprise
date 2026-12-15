# School Prototype Checklist

**Goal:** a working public website for JVTEL Enterprise and a small sales and inventory system: catalog, inventory, POS, receipts, dashboard, customers, warranty, a read-only staff directory, settings, light/dark mode, and two simple chatbots. Staff account creation and access management are deferred to a future implementation.

Use this document as a checklist. Tick an item only after it works with real or safe sample data. Every protected action must be checked in the API as well as hidden in the screen.

**Verification (2026-11-29):** Checked public navigation, staff role landings, 360 px layouts, catalog filters, POS quantities and split-payment controls against isolated PostgreSQL. See the [changelog](../CHANGELOG.md) for the bugs, screen checks and navigation measurements.

**Update (2026-11-23):** A bug sweep fixed checkout, warranty, inventory, settings and access issues and added receipt lookup on the warranty checker, the Condition filter and automatic sign-out. Every public and staff page (staff in preview mode) loaded in headless Chrome without script errors, and the public APIs were checked read-only against the development database. See the [CHANGELOG](../CHANGELOG.md).

**Verification (2026-11-05, updated 2026-11-12):** A live API smoke test against the development database (temporary role accounts and products, all removed afterwards) covered sign-in/out, role gates, stock adjustments, split-payment checkout with receipt and warranty, rejection of bad sales, customers, warranty claims, and settings. Every public and admin page loaded in headless Chrome without script errors (admin pages in local preview mode). The chatbots were checked live on 2026-11-12. Items ticked below passed these checks; see [CHANGELOG.md](../CHANGELOG.md).

## Carlos John C. Aristoki — Lead / AI / Database

### Module and feature checklist

- [x] Create and document the Supabase project connection for the team.
- [x] Run and verify the base PostgreSQL schema and seed data.
- [x] Base business tables use `business_id`, required timestamps, keys, and RLS. Migration 007 fills the identified timestamp gaps; the development schema and triggers were verified.
- [x] Configure Gemini server-side only; never expose its key to browser code.
- [x] Build the public chatbot and the staff assistant with one simple keyword RAG (`src/SimpleRag.php`). See [How the chatbot works](../AI_ARCHITECTURE.md).
- [x] The public chatbot only receives public facts (no cost, stock counts, customers or staff); staff facts depend on the signed-in role.
- [x] Add rate limiting, a fallback when Gemini is unavailable, and a Contact/Messenger handoff when the chatbot cannot answer.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Supabase/PostgreSQL foundation | Shared database — no direct screen | Shared |
| Public chatbot | All public pages as a floating widget | Shared |
| Staff assistant | All admin pages (except the printable receipt) as a floating widget | Shared |

### Screen checklist

- [x] Chat button appears on every public page and does not block important mobile controls.
- [x] Chat shows greeting, loading state, answer state, error state, and handoff link.
- [x] Public pages work when the chatbot service is unavailable; show a friendly fallback instead of breaking the page.

## Aisha Jannah F. Ayo — UX/UI Designer

### Module and feature checklist

- [ ] Create mobile-first flows for public browsing, login, dashboard, inventory, POS, receipt, customers, warranty, and settings.
- [ ] Define approved colors, type sizes, spacing, buttons, forms, cards, tables, status labels, and empty states.
- [ ] Define light and dark theme behavior.
- [x] Document loading, empty, success, validation-error, and server-error states.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Public browsing flow | Home, Products, Services, Contact, FAQ, Testimonials, Warranty | Existing |
| ERP core flow | Login, Dashboard, Inventory, POS, Settings | Existing |
| Receipt flow | Receipt screen | Existing |
| Customer and warranty flow | Customers, Warranty | Existing |

## Jake S. Occeña — Frontend implementation

### Module and feature checklist

- [x] Provide shared public and admin navigation patterns.
- [ ] Provide responsive layouts, theme support, accessible buttons, forms, cards, tables, dialogs, and notifications.
- [ ] Provide shared loading, empty, validation-error, and API-error UI patterns.
- [ ] Keep shared components consistent; coordinate changes before altering common CSS/JS.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Public navigation and theme | All public pages | Shared |
| Admin navigation and shared controls | All admin pages | Shared |
| Shared feedback UI | All public and admin screens | Shared |

### Screen checklist

- [x] Public header/footer work on phone and desktop.
- [x] Admin navigation shows only permitted links.
- [x] Tables, forms, and POS controls remain usable at 360px width.

## Sol Vincent C. Sartaguda — Full-stack Dev 1 — Public website, customers, and warranty

**Progress (2026-11-05):** Public pages, shared navigation, the Customers and Warranty screens, the warranty checker, and sale warranties at checkout were built. Services still needs turnaround information from JVTEL; Contact needs the Messenger link. (2026-11-12: starting prices, warranty policy and company history added.)

### Module and feature checklist

- [x] Build Home, About, Services, Contact, FAQ, Testimonials, and Warranty content.
- [x] Implement FAQ display/search and approved testimonial display.
- [x] Use published product data for featured-product and public browsing areas; do not expose costs or internal stock counts.
- [x] Build customer create/search/update behavior with validation for contact details.
- [x] Show purchase and warranty history only to authorized staff.
- [x] Add staff notes and customer tags.
- [x] Create warranty records from eligible sales and support warranty claims.
- [x] Build the public warranty checker with safe, limited public data.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Store and service content | Home, About, Services | Existing |
| Contact details | Contact | Existing |
| FAQs and public chatbot entry | FAQ | Existing |
| Public testimonials | Testimonials | Existing |
| Featured/public product browsing | Home, Products | Existing |
| Warranty lookup | Warranty page | Existing |
| Customer records and history | Customers, Customer Profile | Existing |
| Warranty claims | Warranty (admin) | Existing |

### Screen checklist

- [x] **Home:** hero, featured products, service overview, store hours, and clear calls to action.
- [x] **About:** shop story, team/location information, and map/contact link.
- [x] **Services:** services and the repair starting-price list (from the `repair_services` setting).
- [ ] **Services:** typical turnaround times (waiting for JVTEL's details).
- [x] **Contact:** both phone numbers, email, address and hours. Owners can configure official social links in Settings.
- [ ] **Contact:** publish the confirmed Messenger and Facebook links once received from JVTEL.
- [x] **FAQ:** searchable questions, answers, and chatbot entry point.
- [x] **Testimonials:** approved reviews, loading/empty/error states.
- [x] **Customers:** search by name/phone, customer creation, loading/no-results/error states.
- [x] **Customer Profile:** contact data, purchase history, warranty list, and allowed edit actions.
- [x] **Warranty Checker/Claims:** IMEI/receipt lookup (customers choose which kind of number), coverage result, claim form/status for staff, and no-result state.

## Julia D. Zacal — Full-stack Dev 2 — Products, inventory, and sales

**Progress (commit `f8e0d45`, 2026-11-05 fix pass):** Built the public catalog and filters, the inventory and POS screens, the receipt, and the products/inventory/sales APIs. Checkout uses centavo math and settings-based receipt numbers, and the product form no longer overwrites stock.

### Module and feature checklist

- [x] Build product create/edit/list behavior with category, price, variant, publish, reorder, and image data.
- [x] Build public product search and filters for keyword, brand, category, condition, price, and availability.
- [x] Build inventory list, low-stock view, stock adjustment, and movement history.
- [x] Build POS cart, quantity checks, discount calculation, payment selection, split payment, and completed sale flow.
- [x] Create receipt data after a completed sale.
- [x] Record stock movements for every sale or authorized adjustment.
- [x] Reject insufficient-stock or invalid-payment sales through the API.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Product catalog and filters | Products, Home | Existing |
| Product management and stock movements | Inventory | Existing |
| Checkout and split payments | POS | Existing |
| Printable receipt | Receipt screen | Existing |

### Screen checklist

- [x] **Products:** filters, clear product cards, price, in-stock status, loading/empty/error states.
- [x] **Inventory:** search, stock quantity, reorder alert, product edit action, and adjustment/movement access for allowed roles.
- [x] **POS:** product search, cart, totals, discount, payment controls, validation, and completion state.
- [x] **Receipt:** receipt number, sold items, payment details, total, print action, and return to POS.

## Czarina A. Maningo — Full-stack Dev 3 — Admin core and staff directory

**Progress (commits `61a5c7d`, `a6bddca`, 2026-11-05 fix pass):** Built login, dashboard, settings, and the shared admin shell with role-filtered navigation and sign-out. Boolean saves and preview-mode restrictions were fixed, and the dashboard is limited to its permitted roles. The Staff page is a read-only directory; creating accounts or changing staff access is deferred.

### Module and feature checklist

- [x] Build secure staff login and logout flow using the existing session approach.
- [x] Build role-aware navigation and server-side access checks for admin pages/actions.
- [x] Build dashboard data for today's sales, transaction count, and low/out-of-stock items.
- [x] Build basic business settings (name, tagline, contact details, address, hours) and checkout tax.
- [x] Validate settings input and prevent non-owners from changing business-level settings.
- [x] Build an owner-only, read-only staff directory showing staff identity, assigned role, account status, and last sign-in. Defer account creation, editing, deactivation, role changes, and password resets.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Role-aware navigation | Admin navigation | Existing |
| Daily business summary | Dashboard | Existing |
| Business and checkout settings | Settings | Existing |
| Read-only staff directory | Staff directory | Existing |
| Staff authentication | Login | Existing |

### Screen checklist

- [x] **Login:** email/password validation, wrong-credential message, loading state, and redirect after success.
- [x] **Auto sign-out (PRD US-05):** staff pages sign out after `SESSION_LIFETIME` with no activity and send any expired session to the sign-in page.
- [x] **Admin navigation:** shows only allowed modules and has logout action.
- [x] **Dashboard:** summary cards/widgets, no-data state, error state, and readable mobile layout.
- [x] **Settings:** grouped fields, save confirmation, validation feedback, and owner-only controls.
- [x] **Staff directory:** owner-only read-only list of staff name, email, role, status, and last sign-in; no account-changing controls.

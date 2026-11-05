# Phase 1 — MVP Checklist

**Goal:** deliver a working public website and ERP core: catalog, inventory, POS, receipts, dashboard, settings, light/dark mode, and public FAQ chatbot.

Use this document as a checklist. Tick an item only after it works with real or safe sample data. Every protected action must be checked in the API as well as hidden in the screen.

**Verification update (2026-11-05, after the fix pass):** A live API smoke test against the development database (five temporary role accounts, temporary products, all removed afterwards) passed 100 checks: sign-in/out, role gates, stock adjustments, split-payment checkout with receipt, journal and warranty, rejection of bad sales, repairs, warranty claims, customers, the website inbox and reviews, settings, permissions and module switches, and one public chatbot call that answered with a handoff link and no cost data. Every public and admin page also loaded in headless Chrome without script errors (admin pages in local preview mode). Items ticked below passed these checks; see `docs/CHANGELOG.md` for the fixes made first. The inventory and dashboard role findings in the earlier note were fixed.

**Earlier verification note (2026-11-05):** The public catalog loaded seeded products, and owner, manager, cashier, technician, and bookkeeper test accounts could sign in. Anonymous requests to the tested staff APIs were rejected. Invalid inventory, sales, settings, and permissions requests were rejected. These checks do not cover complete screen, checkout, stock, or permissions workflows. The inventory API denied technicians and bookkeepers despite the PRD describing limited inventory access; dashboard data was returned to every signed-in role, so its role-specific visibility needs review.

## CJ — Lead / AI / Database

### Module and feature checklist

- [x] Create and document the Supabase project connection for the team.
- [x] Run and verify the base PostgreSQL schema and seed data.
- [ ] Confirm every base business table uses `business_id`, required timestamps, keys, and RLS.
- [ ] Review database requests from the three full-stack developers before a shared-schema change.
- [x] Configure Gemini server-side only; never expose its key to browser code.
- [x] Build the public chatbot using FAQ, published products, and warranty information only.
- [x] Add rate limiting and a clear Contact/Messenger handoff when the chatbot cannot answer.
- [ ] Test that the chatbot never returns cost, private customer data, internal stock quantities, or staff data.

_Open (CJ):_ one live check confirmed no cost price in a chatbot answer; run the full `docs/ai-evals.jsonl` privacy cases before ticking. Schema check: every table has `business_id` and RLS, but `sale_items` has no timestamps and `settings`/`role_permissions` have no `created_at` — decide whether to add them before ticking the timestamps item.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Supabase/PostgreSQL foundation | Shared database — no direct screen | Shared |
| Public chatbot | All public pages as a floating widget | Shared |
| Chatbot public context | FAQ, Products, Warranty | Existing |

### Screen checklist

- [x] Chat button appears on every public page and does not block important mobile controls.
- [x] Chat shows greeting, loading state, answer state, error state, and handoff link.
- [x] Public pages work when chatbot service is unavailable; show a friendly fallback instead of breaking the page.

### Test and handoff checklist

- [x] Test database connection, seeded owner login, and public catalog from the same database.
- [ ] Review product, POS, and dashboard integrations before merge.
- [ ] Ask UX/UI Designer to review chat flow; ask Frontend Lead to review shared chat UI.

## UX/UI Designer

### Module and feature checklist

- [ ] Create mobile-first flows for public browsing, login, dashboard, inventory, POS, receipt, and settings.
- [ ] Define approved colors, type sizes, spacing, buttons, forms, cards, tables, status labels, and empty states.
- [ ] Define light and dark theme behavior.
- [ ] Document loading, empty, success, validation-error, and server-error states.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Public browsing flow | Home, Products, Services, Contact, FAQ, Testimonials | Existing |
| ERP core flow | Login, Dashboard, Inventory, POS, Settings | Existing |
| Receipt flow | Receipt/invoice screen | New |

### Screen checklist

- [ ] Review Home, Products, Services, Contact, FAQ, Testimonials, Login, Dashboard, Inventory, POS, Receipt, and Settings wireframes.
- [ ] Confirm a 360px-wide layout before implementation begins.
- [ ] Confirm POS can be understood quickly by a cashier during a busy sale.

### Test and handoff checklist

- [ ] Review feature-owner screenshots or deployed screens against approved flows.
- [ ] Send reusable visual rules to Frontend Lead before page implementation.

## Frontend Lead

### Module and feature checklist

- [ ] Provide shared public and admin navigation patterns.
- [ ] Provide responsive layouts, theme support, accessible buttons, forms, cards, tables, dialogs, and notifications.
- [ ] Provide shared loading, empty, validation-error, and API-error UI patterns.
- [ ] Keep shared components consistent; coordinate changes before altering common CSS/JS.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Public navigation and theme | All public pages | Shared |
| Admin navigation and shared controls | Login, Dashboard, Inventory, POS, Settings | Shared |
| Shared feedback UI | All public and admin screens | Shared |

### Screen checklist

- [ ] Public header/footer work on phone and desktop.
- [ ] Admin sidebar/topbar shows only permitted navigation links.
- [ ] Tables, forms, and POS controls remain usable at 360px width.

### Test and handoff checklist

- [ ] Check keyboard navigation, contrast, light/dark mode, and browser-console errors on shared UI.
- [ ] Review visible changes from feature owners before merge.

## Sol — Full-stack Dev 1 — Public website

**Progress (2026-11-05, built by CJ with approval):** All public pages, `inquiries.php`, `testimonials.php`, `site.php`, the shared header/footer (`nav.js`, `public.css`) and the Website inbox were built and verified. Still open: Services starting prices and turnaround (need JVTEL's price list), the Messenger link on Contact (seed has a placeholder), the page-state test run, and CJ/design reviews.

### Module and feature checklist

- [x] Build Home, About, Services, Contact, FAQ, and Testimonials content flows.
- [x] Implement public inquiry submission and staff review status.
- [x] Implement FAQ display/search and approved testimonial display/submission.
- [x] Use published product data for featured-product or public browsing areas; do not expose costs or internal stock counts.
- [x] Check public POST actions for validation, spam/rate-limit handling, and safe error messages.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Store and service content | Home, About, Services | Existing |
| Public inquiry form | Contact | Existing |
| Inquiry review | Website Admin | New |
| FAQs and public chatbot entry | FAQ | Existing |
| Public testimonials | Testimonials | Existing |
| Testimonial review | Website Admin | New |
| Featured/public product browsing | Home, Products | Existing |

### Screen checklist

- [x] **Home:** hero, featured products, service overview, store hours, and clear calls to action.
- [x] **About:** shop story, team/location information, and map/contact link.
- [ ] **Services:** repair categories, starting prices, and turnaround information.
- [ ] **Contact:** phone/email/Messenger/hours plus inquiry form with validation and success message.
- [x] **FAQ:** searchable questions, answers, and chatbot entry point.
- [x] **Testimonials:** approved reviews, submission form, loading/empty/error states.
- [x] **Website admin area:** authorized staff can view inquiries and approve/manage testimonials.

### Test and handoff checklist

- [ ] Test pages with no testimonials, no FAQ matches, invalid form fields, and a failed submission.
- [ ] Ask CJ to review public-data safety and UX/UI + Frontend Lead to review visible screens.

## Julia — Full-stack Dev 2 — Products, inventory, and sales

**Progress (commit `f8e0d45`):** Added the public catalog and filters, inventory and POS interfaces, sales history, and products/inventory/sales API code.

**2026-11-05 fix pass:** The commit referenced `format.js`, `ui-helpers.js`, `sales-history.js` and `receipt.html` without including them, so POS and Inventory could not load; they were rebuilt. Checkout now uses centavo math and settings-based receipt numbers, and the product form no longer overwrites stock. Verified items are ticked. Still open: printing a receipt on phone/desktop has not been checked in a real browser session.

### Module and feature checklist

- [x] Build product create/edit/list behavior with category, price, variant, publish, reorder, and image data.
- [x] Build public product search and filters for keyword, brand, category, price, and availability.
- [x] Build inventory list, low-stock view, stock adjustment, and movement history.
- [x] Build POS cart, quantity checks, discount calculation, payment selection, split payment, and completed sale flow.
- [x] Create receipt data and sales history after a completed sale.
- [x] Record stock movements for every sale or authorized adjustment.
- [x] Reject insufficient-stock or invalid-payment sales through the API.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Product catalog and filters | Products, Home | Existing |
| Product management and stock movements | Inventory | Existing |
| Checkout and split payments | POS | Existing |
| Printable receipt | Receipt/invoice screen | New |
| Previous transactions | Sales History | New |

### Screen checklist

- [x] **Products:** filters, clear product cards, price, in-stock status, loading/empty/error states.
- [x] **Inventory:** search, stock quantity, reorder alert, product edit action, and adjustment/movement access for allowed roles.
- [x] **POS:** product search/scan input, cart, totals, discount, payment controls, validation, and completion state.
- [x] **Receipt:** receipt number, sold items, payment details, total, print action, and return to POS/sales history.
- [x] **Sales History:** date/filter controls, list state, receipt opening, and no-results state.

### Test and handoff checklist

- [x] Test cashier cannot see cost/profit and cannot perform manager-only product actions.
- [ ] Test sale updates inventory and a receipt can be printed on phone/desktop.
- [ ] Ask CJ to review database/stock integrity; ask design leads to review POS and table layout.

## Czarina — Full-stack Dev 3 — Admin core

**Progress (commits `61a5c7d`, `a6bddca`):** Added login, dashboard, settings and admin navigation code, related APIs, and placeholder admin styling. A sample-data preview is available.

**2026-11-05 fix pass:** Boolean saves (users, permissions, checkout settings) were failing and are fixed; the dashboard is now limited to owner/manager/bookkeeper; one shared admin shell provides role-filtered navigation and sign-out; preview mode is limited to localhost. Still open: dashboard best sellers, settings for logo/payment methods/theme preference, and the dashboard/settings screen reviews.

### Module and feature checklist

- [x] Build secure staff login and logout flow using the existing session approach.
- [x] Build role-aware navigation and server-side access checks for admin pages/actions.
- [ ] Build dashboard data for daily sales, transaction count, best sellers, and low/out-of-stock items.
- [ ] Build basic business settings: name, logo, contact details, hours, branding, payment methods, and theme preference.
- [x] Validate settings input and prevent non-owners from changing business-level settings.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Staff authentication | Login | Existing |
| Role-aware navigation | Admin navigation | Existing |
| Daily business summary | Dashboard | Existing |
| Business and payment settings | Settings | Existing |

### Screen checklist

- [x] **Login:** email/password validation, wrong-credential message, loading state, and redirect after success.
- [x] **Admin navigation:** shows only allowed modules and has logout action.
- [ ] **Dashboard:** summary cards/widgets, no-data state, error state, and readable mobile layout.
- [ ] **Settings:** grouped fields, save confirmation, validation feedback, and owner-only controls.

### Test and handoff checklist

- [x] Test each role against pages and API endpoints, including direct URL access.
- [ ] Ask CJ to review authentication/database integration and design leads to review dashboard/settings layout.

> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](../FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# Phase 1 — MVP Checklist

**Goal:** deliver a working public website and ERP core: catalog, inventory, POS, receipts, dashboard, settings, light/dark mode, and public FAQ chatbot.

Use this document as a checklist. Tick an item only after it works with real or safe sample data. Every protected action must be checked in the API as well as hidden in the screen.

**Verification update (2026-11-05, after the fix pass):** A live API smoke test against the development database (five temporary role accounts, temporary products, all removed afterwards) passed 100 checks: sign-in/out, role gates, stock adjustments, split-payment checkout with receipt, journal and warranty, rejection of bad sales, repairs, warranty claims, customers, the website inbox and reviews, settings, permissions and module switches, and one public chatbot call that answered with a handoff link and no cost data. Every public and admin page also loaded in headless Chrome without script errors (admin pages in local preview mode). Items ticked below passed these checks; see `docs/CHANGELOG.md` for the fixes made first.

## CJ — Lead / AI / Database

### Module and feature checklist

- [x] Create and document the Supabase project connection for the team.
- [x] Run and verify the base PostgreSQL schema and seed data.
- [x] Base business tables use `business_id`, required timestamps, keys, and RLS. Migration 007 fills the identified timestamp gaps; the development schema and triggers were verified.
- [x] Public chatbot responses exclude cost, private customer data, internal stock quantities, and staff data through a reviewed-content boundary. Review published content before approving it for chat; unreviewed or changed content hands off.
- [x] Configure Gemini server-side only; never expose its key to browser code.
- [x] Build the public chatbot using FAQ, published products, and warranty information only.
- [x] Add rate limiting and a clear Contact/Messenger handoff when the chatbot cannot answer.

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

## Sol — Full-stack Dev 1 — Public website

**Progress (2026-11-05):** Public pages, shared navigation, and the Website inbox were built. Services still needs starting prices and turnaround information from JVTEL; Contact needs the Messenger link.

### Module and feature checklist

- [x] Build Home, About, Services, Contact, FAQ, and Testimonials content flows.
- [x] Implement public inquiry submission and staff review status.
- [x] Implement FAQ display/search and approved testimonial display/submission.
- [x] Use published product data for featured-product or public browsing areas; do not expose costs or internal stock counts.
- [x] Public submissions provide validation, spam/rate-limit handling, and safe error messages.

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

## Julia — Full-stack Dev 2 — Products, inventory, and sales

**Progress (commit `f8e0d45`):** Added the public catalog and filters, inventory and POS interfaces, sales history, and products/inventory/sales API code.

**2026-11-05 fix pass:** Missing POS, inventory, and receipt files were rebuilt. Checkout uses centavo math and settings-based receipt numbers, and the product form no longer overwrites stock.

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

## Czarina — Full-stack Dev 3 — Admin core

**Progress (commits `61a5c7d`, `a6bddca`):** Added login, dashboard, settings and admin navigation code, related APIs, and placeholder admin styling. A sample-data preview is available.

**2026-11-05 fix pass:** Boolean saves (users, permissions, checkout settings) were failing and are fixed; the dashboard is now limited to owner/manager/bookkeeper; one shared admin shell provides role-filtered navigation and sign-out; preview mode is limited to localhost. Still open: dashboard best sellers, settings for logo/payment methods/theme preference.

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

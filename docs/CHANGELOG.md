# Changelog

Notable changes to MSMease, newest first.

## 2026-12-05 — Vercel deployment

- Moved to Vercel's Container Runtime. Every PHP request on the `vercel-php` runtime failed with `FUNCTION_INVOCATION_FAILED`, even for unknown endpoints that never load app code, so the products page and the chatbot could not load. The runtime is archived and affected by a Vercel platform change ([vercel-community/php#650](https://github.com/vercel-community/php/issues/650)). A root `Dockerfile` now runs FrankenPHP (PHP 8.4 with `pdo_pgsql`), and the `Caddyfile` serves only `public/`. `vercel.json` and `vercel/router.php` were removed.
- Added `vercel.json` and `.vercelignore` to host the site on Vercel with the community `vercel-php` runtime. `.php` source and `.env` are never served or uploaded.
- The first deploy failed: each of the 15 API files became its own serverless function, and the Hobby plan allows 12. Every `/api/*.php` request now goes through `vercel/router.php`, so the API is one function. The router accepts only names of files inside `public/api/`. Path traversal, `.env` and unknown names return 404. Query parameters still reach the endpoint unchanged.
- `env()` now also reads real environment variables through `getenv()`, so hosts without a `.env` file get their settings. Values in `.env` still take priority.
- Sessions can be stored in the database (`SESSION_DRIVER=database`, migration `011_php_sessions.sql`). This is the default on Vercel, where session files are lost between requests and staff would be signed out at random. Local and XAMPP setups keep file sessions. A simulated lifecycle confirmed four behaviors: anonymous visits store nothing, forged session IDs are refused, sign-in survives the next request, and sign-out deletes the row.

## 2026-12-05 — JVTEL contact links

Added the supplied Facebook page and its matching direct Messenger URL to fresh database seed data. Migration 012 fills empty or generic social-link placeholders for the JVTEL business while preserving custom links already saved in Settings. Contact, footer, and chatbot Messenger actions use the saved destinations.


## 2026-11-29 — Public catalog, navigation and chat

Checked the school PRD and page inventory against the public and staff screens. The client information confirms Cash and GCash. The verification report names the social page but gives no confirmed destination URL. Turnaround times and social links still need JVTEL's input.

| How to reproduce the previous behavior | Fix and verification |
|---|---|
| Let the Products list succeed while the filter request fails. | Retry filters now reloads the choices independently. The button disappears on success, including when public button styles are active. |
| Fail the first shared site request, restore connectivity and request it again on the same page. | The failed promise is discarded. Concurrent callers still share one retry. Checked with a one-time server failure. |
| Open Home with none of the hand-picked devices published. | Home now shows published catalog alternatives. An empty list or failed request clears its wireframes and explains the result. All three cases passed. |
| Return zero approved reviews or fail the reviews request. | Home and Testimonials now use the approval-filtered API. Both empty and failure states clear the list. No local review text can reappear after withdrawal. |
| Read the payment gallery on Products. | It listed unconfirmed wallets and cards. The page now names the two confirmed in-store payment methods. |
| Follow a public header link or return to a visited staff page. | Removed the click delay. Staff navigation reuses blank HTML templates and still fetches current permissions and data. Tested rapid clicks, history, reload, modified clicks and expired sessions. |
| Load Services before scrolling to the archive. | The eight photos now wait until the gallery approaches the viewport. Verified the initial network trace and rotated through every photo. |
| Fail a chat send, retry it, or open chat on a short mobile viewport. | The question stays visible with its retry action. The composer stays in view, and the close control clears the sticky header. Tested rate limiting, long replies, Escape and focus return in both themes. |

### Local navigation measurements

Medians of three runs per version on the same machine and test database. Each run used a fresh Chromium context at 1366 × 768, 70 ms latency and 750 KB/s download. Time runs from activating the link to the first visible destination result. Counts include same-origin requests started in that interval.

| Navigation | Before | After | Requests before / after |
|---|---:|---:|---:|
| Home → Products | 2,147 ms | 993 ms | 38 / 24 |
| Products → Services | 1,573 ms | 969 ms | 30 / 22 |
| Dashboard → Inventory | 856 ms | 857 ms | 7 / 7 |
| Inventory → POS | 835 ms | 847 ms | 5 / 5 |
| POS → previously visited Inventory | 324 ms | 218 ms | 3 / 2 |

### Regression checks

- Signed in through the form with all five roles on isolated PostgreSQL. Checked their landing pages and owner-only Settings. Exercised stock adjustments, rejected and split-payment sales, receipt printing, warranty lookup and settings writes. Both chat endpoints answered using the database-fact fallback.
- Checked public and authenticated workspace screens at 360 px and 1366 px in both themes. No page-level horizontal overflow or uncaught JavaScript errors appeared. Compared public header, Services hero, Inventory and POS card header screenshots against the starting revision at both widths.
- PHP and JavaScript syntax checks and the SimpleRag suite passed. No schema migration is required for these changes.

## 2026-11-23 — Bug sweep, missing PRD features, and docs

A review of the backend, the staff screens and the public site against the PRD and the coding guide. No database migration is needed.

### Fixed — checkout and inventory

- A sale discount could give a free item a negative line total. Rounding leftovers now go to the most expensive line.
- A warranty of N days ended on day N + 1. `ends_on` is now the last covered day for new sales; older rows were not rewritten.
- Untracked products had no quantity limit, so a huge quantity caused a server error. Each line now allows up to 9,999 units.
- The product form accepted prices like `1e3`, `12.345` or one billion, which checkout could not read, so the item sold for ₱0. Both now share `src/Money.php`.
- POS kept old prices for items already in the cart after a price change, so every checkout retry failed. Reloading the product list now updates the cart.
- Inventory controls used a fixed owner/manager list instead of the permission settings. The stock panel also kept the old count after an adjustment and said "0 on hand" for untracked products.

### Fixed — warranty, customers, settings and access

- Claims could be filed on expired warranties, and a double click filed the same claim twice.
- Technicians saw Repaired/Closed on every claim but can only update claims for their own repairs.
- Technicians' purchase links in Customers led to an access-denied receipt page.
- If Settings failed to load, saving the empty form erased the business profile and social links. The forms now stay locked until the data loads.
- The staff assistant ignored module switches and permission overrides; it now needs inventory view for stock and dashboard view for sales.
- Sign-in answered faster for unknown emails. Session cookies are HTTPS-only in production, unknown session IDs are refused, and PHP no longer deletes sessions before `SESSION_LIFETIME`.
- The audit log now keeps cost, category and barcode changes on products, and the old values of profile and tax changes.
- The public warranty checker could list every sale by counting receipt numbers. It now allows 20 lookups per browser session every 10 minutes.

### Fixed — screens

- Staff pages flashed the public theme before the signed-in user's theme loaded.
- A reloaded receipt said "Sale recorded" again.
- Home and Testimonials showed the built-in reviews even when staff un-approved them; reviews now come from the database.
- Warranty results, the repair notice and mint cards kept light backgrounds in dark mode.
- Products' Retry listed every brand twice; unknown availability values showed an empty badge; the menu missed the current page on hosts without `.html`; the chat's contact link ignored the saved Messenger link outside the FAQ.
- The dashboard and settings pages loaded `theme.js` before the charset tag.

### Added

- **PW-11:** the public warranty checker can look up a receipt number as well as an IMEI or serial number.
- **IN-03:** a Condition filter (Brand-new, Pre-owned) on the Products page.
- **US-05:** staff pages sign out after `SESSION_LIFETIME` with no activity, and a `401` on any staff request opens the sign-in page. `auth/me.php` returns `session_lifetime`.

### Docs

- Rewrote the README (project description, features, team, roles, security, structure) and the PRD (v1.2 with statuses, business rules, flows, permissions matrix and glossary).
- Updated the API reference, the Supabase migration list (migration 010), the feature inventory, the task checklist and the regression checks.

## 2026-11-22 — Staff navigation, chat, and warranty lookup

- The sidebar and staff chat previously rebuilt on every admin page. Keep the shell mounted and replace the workspace content with wireframes while it loads. Combine the initial Inventory and Warranty requests. Checked sidebar visibility, page history, and retry and sign-in behavior under delayed or failed responses.
- Replace loading text on public lists with wireframes. Compress the existing Home, About, and Services photos as WebP. The served photo sets are 96%, 96%, and 93% smaller respectively.
- Home could show the price of a different storage or color variant and label an unverified device as available. Match a single live variant before showing its price and availability.
- Give both chat widgets a shared composer and distinct bubbles. Keep a draft when sending fails and prevent duplicate sends. Keep the FAQ's inline chat and expose the Home launcher immediately. Checked live replies, keyboard focus, and 360 px layout.
- Add password visibility and a sign-in theme control. Use permissions from the sign-in response to choose the landing page. Exit preview now works on the default preview ports.
- The public IMEI checker could not find devices sold in POS because checkout did not record identifiers. Capture optional IMEIs and serial numbers on covered units. Receipt lookup still works for older sales and consolidates identical coverage. An isolated PostgreSQL test verified split payments, lookup by both kinds of identifier, receipt lookup and rollback on rejected checkout.
- Ignore stale Inventory, customer, and warranty responses. Keep late customer details from replacing another customer's form and ignore duplicate submits while a save is pending.
- The checklist still depends on JVTEL for confirmed social links, turnaround times, and other business details listed in the PRD.

## 2026-11-22 — Prototype fixes and verification

- Reconnect the redesigned Products page to live published inventory. Searches, filters, sorting and pagination use the catalog API. Show tracked availability and the in-store label without publishing quantities or costs. Remove the static stock snapshot from the web root and list the confirmed payment methods, Cash and GCash.
- Show every published FAQ and both published telephone numbers. Let owners save validated Messenger and Facebook links in Settings. The site uses its Contact page while the Messenger URL is pending.
- Clarify the repair process and show when Services is using documented fallback prices. Fix broken punctuation and remove the unconfirmed promise of warranty coverage on every repair.
- Use the shop's local date for dashboard and assistant sales summaries and warranty dates. Show separate low-stock and out-of-stock counts across all tracked products.
- Keep staff theme preferences separate per account in each browser. Contain the POS and warranty tables inside their horizontal scroll areas on phones.
- Verify role permissions for all five roles and the publish-to-checkout flow in an isolated PostgreSQL database. The shared development site was used for the public page and existing owner sign-in check.

## 2026-11-14 — Admin screen review and public contact link

- Review the Dashboard, Business settings and read-only Staff directory in local sample-data preview without a database; confirm the displayed data, fields, owner-only navigation, and staff read-only scope.
- Mark the Dashboard, Settings and Staff directory screen checklist items complete after review.
- Add a Contact us link to the public website footer. The Contact page and footer Visit us details already read customer-facing phone, email, address and hours from the business profile through `site.php`.

## 2026-11-14 — Prototype admin scope and navigation

- Keep the Staff page as an owner-only, read-only directory showing staff identity, role, account status and sign-in details. Defer account creation, editing, deactivation, role changes and password resets.
- Keep Settings owner-only in the navigation and API; other existing role accounts retain their restricted module access.
- Group the existing admin links into Daily work, Customers & warranty, and Administration to make the main screens easier to scan.
- Record the inventory workbook as received reference material; importing it into the application remains out of scope and needs data review.
- Update the README, PRD, API reference, feature map, task checklist and smoke-check guidance to match the agreed scope.

## 2026-11-12 — JVTEL business information

JVTEL sent its company profile, warranty policy, payment types and repair price list. The client information is kept in [reference/JVTEL_BUSINESS_INFO.md](reference/JVTEL_BUSINESS_INFO.md).

- **Migration 009** (`009_jvtel_business_update.sql`):
  - adds `products.track_stock`, so stock is counted only for gadgets (Smartphones, Tablets)
  - renames and adds categories to match JVTEL's products and services
  - turns off Maya, card and bank, leaving Cash and GCash
  - stores the 14-item repair starting-price list in the `repair_services` setting
  - rewrites the FAQs from the client information
  - sets sample warranty days to the policy: brand-new 7, pre-owned 60, accessories 7, tempered glass 0
- **POS and Inventory.** Untracked products can be sold without a stock limit and never show as low stock. The product form has a warranty-days field, a "Track stock" checkbox and the conditions Brand-new / Pre-owned.
- **Warranty records.** `warranty_days` is the period JVTEL handles. A brand-new item's coverage text also points to the 1-year manufacturer warranty at the brand's service center.
- **Website:**
  - About shows the history (since 2000, established 2005), mission, vision, brands and product lines.
  - Services shows the price list from `site.php`.
  - Warranty shows the full policy, the brand service centers and the claim requirements.
  - Laptop and tablet repair and the "workmanship warranty" claim are removed.
- **Chatbots** know the repair starting prices and the new warranty wording.
- A green accent color (`--color-accent`) joins the blue primary, following JVTEL's blue, green and white.

### Still open

- Testimonials, typical turnaround times, VAT status, logo and store photos, staff roles, Messenger/Facebook links, and JVTEL's inventory list (see PRD §12).

## 2026-11-12 — School prototype scope

- The staff system includes Dashboard, POS, Receipt, Inventory, Customers, Warranty, a read-only Staff directory and Settings. Receipts open from POS and from a customer's history. Important actions are still recorded in `audit_log`.
- Both chatbots use `src/SimpleRag.php`: keyword search over shop facts from the database, then a Gemini answer that uses only those facts. Without a Gemini key, the best matching fact is shown instead.
- The public chatbot answers normal questions about the shop and never sees cost prices or stock counts.
- The staff assistant is a floating widget on admin pages. Stock counts are given to owners, managers and cashiers; today's sales only to owners and managers.
- Docs describe only the prototype. New: [How the chatbot works](AI_ARCHITECTURE.md), the team checklist [prototype-tasks.md](tasks/prototype-tasks.md), and the test `tests/simple_rag_test.php`.
- The seeded FAQ about repair status now tells customers to call or message the shop with their job number.

## 2026-11-05 — Business foundation

- Add migration 007 for missing timestamps, backfill historical values, and extend schema verification.

## 2026-11-05 — Fixes and completion pass after the 2026-11-04 collaborator work

Follow-up to the admin and sales/inventory work in `61a5c7d`, `a6bddca` and `f8e0d45`.

### Fixed

- **POS and Inventory could not load.** `format.js`, `ui-helpers.js` and `receipt.html` were referenced but never committed; they now exist, and POS opens a printable receipt after a sale.
- **Saving a "false" value failed.** Deactivating a user and saving checkout with VAT off returned 500 errors (PDO sends PHP `false` as an empty string). Booleans now go through `Database::bool()`.
- **Checkout money and errors.** Totals and tax are computed in whole centavos (matching the POS screen); amounts with more than two decimals are rejected; database errors are no longer shown to cashiers; product rows lock in a fixed order; receipt numbers use the `OR-` prefix and counter from Settings; only enabled payment methods are accepted.
- **Inventory edits could undo sales.** Saving the product form no longer writes the stock count it loaded; quantity changes go through stock adjustments only, and fields left out of a request keep their values.
- **Warranty claims could not be created** (no way to find a warranty ID). Staff warranty search added; sales now create warranties for products with warranty days; only owners and managers approve or deny claims.
- **Role access now matches the PRD.** Dashboard is limited to owner, manager and bookkeeper; technicians can view parts stock (no cost).
- **Admin preview mode** (sample data without a database) could be switched on from any host with `?preview=1` and leaked onto public pages. It now works only on `localhost` admin pages.
- Staff password fields no longer get the owner's saved password autofilled.

### Added

- **Shared admin shell** on every admin page: one navigation filtered by the user's permissions, sign out, dark/light toggle, phone menu, and the staff assistant widget.
- **Admin screens:** Customers (profile with purchases and warranties), Warranty (search, claims, approvals), and a customer search picker in POS.
- **Public website:** Home, About, Services, Contact, FAQ, Testimonials and Warranty check pages, plus a shared header/footer with the chatbot on every page (`nav.js`, `public.css`, `api/site.php`).
- **APIs:** `testimonials.php` (was empty) and `warranty.php` staff search.
- **Database:** migrations renamed/added — `004_repairs_admin_finance.sql` (was `20261102_…`), `005_permission_features.sql`, `006_standard_accounts_for_new_businesses.sql`; `verify_schema.sql` covers the new tables.
- **Docs:** [API reference](API.md), this changelog, migration list in [Supabase operations](SUPABASE_OPERATIONS.md), and the live smoke checklist and preview-mode guide in [tests/README.md](../tests/README.md).

### Still open

- Real JVTEL reviews, Messenger/Facebook links, and repair starting prices and turnaround times for the Services page (see PRD §12).

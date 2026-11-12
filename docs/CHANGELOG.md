# Changelog

Notable changes to MSMease, newest first.

## 2026-11-12 — School prototype: fewer staff pages

- Remove the audit log viewer (`admin/audit.html`, `api/audit.php`) and the `audit` permission key. `Audit::record` still writes to `audit_log`.
- Remove the sales history and daily cash summary pages and the `view=history` and `view=cash_summary` branches of `sales.php`. Receipts still open from POS and customer history.

## 2026-11-12 — School prototype: simple RAG chatbots

- Both chatbots now use `src/SimpleRag.php`: keyword search over shop facts from the database, then a Gemini answer that uses only those facts. Without a Gemini key, the best matching fact is shown instead.
- The public chatbot answers normal questions (it previously needed review records that nothing created) and still never sees cost prices or stock counts.
- The staff assistant is a floating widget. Stock counts are given to owners, managers and cashiers; today's sales only to owners and managers.
- Removed: vector search and embeddings, knowledge uploads, LLM tool routing, AI settings, draft mode, the assistant page, `ai_audit_events` logging and chat history. The old AI tables remain in the database but are unused.
- New docs: [How the chatbot works](AI_ARCHITECTURE.md). New test: `tests/simple_rag_test.php`.

## 2026-11-05 — Business foundation and public chatbot privacy

- Add migration 007 for missing timestamps, backfill historical values, and extend schema verification.
- Add migration 008 and a review workflow; public chat uses exact matches against reviewed content and hands other requests to Contact.

## 2026-11-05 — Fixes and completion pass after the 2026-11-04 collaborator work

Follow-up to the admin, finance and sales/inventory work in `61a5c7d`, `a6bddca` and `f8e0d45`.

### Fixed

- **POS, Inventory and Sales History could not load.** `format.js`, `ui-helpers.js`, `sales-history.js` and `receipt.html` were referenced but never committed; they now exist, and POS opens a printable receipt after a sale.
- **Saving a "false" value failed.** Deactivating a user or account, saving role permissions, and saving checkout with VAT off returned 500 errors (PDO sends PHP `false` as an empty string). Booleans now go through `Database::bool()`.
- **Checkout money and errors.** Totals, tax and journal amounts are computed in whole centavos (matching the POS screen); amounts with more than two decimals are rejected; database errors are no longer shown to cashiers; product rows lock in a fixed order; receipt numbers use the `OR-` prefix and counter from Settings; only enabled payment methods are accepted.
- **Inventory edits could undo sales.** Saving the product form no longer writes the stock count it loaded; quantity changes go through stock adjustments only, and fields left out of a request keep their values.
- **Repairs.** Releasing a job in the same save as a labor change now bills the new labor; money fields lock once a job is closed; parts can be returned so a job can be cancelled; repair warranties store the job number so customers can look them up.
- **Warranty claims could not be created** (no way to find a warranty ID). Staff warranty search added; sales now create warranties for products with warranty days; only owners and managers approve or deny claims.
- **Role access now matches the PRD.** Dashboard is limited to owner, manager and bookkeeper; technicians can view repair parts (no cost); cashiers can record repair payments but technicians cannot; standard accounts used by checkout cannot be deactivated; dashboard, sales, inventory and website can be controlled from Permissions.
- **Admin preview mode** (sample data without a database) could be switched on from any host with `?preview=1` and leaked onto public pages. It now works only on `localhost` admin pages.
- **Missing Role permissions page** (`admin/permissions.html`) added.
- Staff password fields no longer get the owner's saved password autofilled.

### Added

- **Shared admin shell** on every admin page: one navigation filtered by the user's permissions, sign out, dark/light toggle, phone menu, and the staff AI assistant widget.
- **Admin screens:** Customers (profile with purchases, repairs and warranties), Warranty (search, claims, approvals), Website inbox (contact messages and review approval), readable Reports and Audit tables with CSV export, customer search pickers and a technician list in repair intake and POS.
- **Public website:** Home, About, Services, Contact, FAQ, Testimonials, Warranty check and Repair tracker pages, plus a shared header/footer with the chatbot on every page (`nav.js`, `public.css`, `api/site.php`).
- **APIs:** `inquiries.php` and `testimonials.php` (were empty), with honeypot, rate limits and a same-site check for public forms (`src/PublicForms.php`); `repairs.php` parts and technician views; `warranty.php` staff search.
- **Database:** migrations renamed/added — `004_repairs_admin_finance.sql` (was `20261102_…`), `005_permission_features.sql`, `006_standard_accounts_for_new_businesses.sql`; `verify_schema.sql` covers the new tables.
- **Docs:** [API reference](API.md), this changelog, migration list in [Supabase operations](SUPABASE_OPERATIONS.md), and the live smoke checklist and preview-mode guide in [tests/README.md](../tests/README.md).

### Still open

- Sale returns/voids, IMEI unit tracking at checkout, purchasing, end-of-day closing.
- Settings for logo, payment methods and appearance; best sellers on the dashboard.
- Opening stock and adjustments are not yet posted to the Inventory account.
- Real JVTEL reviews, Messenger/Facebook links and repair price list (see PRD §12).

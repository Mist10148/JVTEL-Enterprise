# Tests

## Automated (no database needed)

```bash
php tests/rag_chunk_test.php
php tests/ai_policy_test.php
php tests/public_chat_test.php
```

They check knowledge chunking, AI request validation, draft safety and role-tool isolation. Use `docs/ai-evals.jsonl` for manual Gemini evaluation after migrations and credentials are available.

Before every commit, also lint what you changed:

```bash
php -l public/api/sales.php      # each changed PHP file
node --check public/assets/js/admin/pos.js   # each changed JS file
```

## Live smoke checklist (development database only)

Run `php -S localhost:8000 -t public` with a development `.env`. Create one temporary account per role (owner, manager, cashier, technician, bookkeeper) and temporary products — do not change the seeded catalog — then check:

| Area | Check |
|---|---|
| Sign-in | Each role can sign in; `auth/me.php` returns `permissions`; sign out ends the session. |
| Role gates | Dashboard: owner/manager/bookkeeper only. Inventory: technician sees repair parts only and no cost; cashier sees no cost; bookkeeper is refused. Technician cannot sell. Cashier cannot open the website inbox. |
| Stock | `adjust_stock` records a movement; editing a product never changes its quantity. |
| POS | A split-payment sale with a discount succeeds, uses the `OR-` receipt counter, lowers stock, posts a balanced journal, creates a warranty for products with warranty days, and opens on the receipt page. Insufficient stock, a wrong payment total and three-decimal amounts are rejected. |
| Booleans | Deactivate and reactivate a user, save role permissions with unticked boxes, and save checkout with VAT off — all succeed. A standard system account cannot be deactivated. |
| Repairs | Intake with customer/technician pickers; add a part, return it, then cancel. Release with a new labor charge bills that amount; labor is locked afterwards. Cashier can record the payment; technician cannot. The public tracker and warranty lookup find the job number. |
| Warranty | Staff search returns the warranty; technician files a claim but cannot approve it; manager approves. |
| Website | Contact form needs email or phone; a pending review is not public until approved. |

Remove every temporary record afterwards (sales, journals, warranties, repairs, stock movements, customers, inquiries, reviews, audit rows and the temporary users), and restore the receipt counter and checkout settings.

## Screen check without a database (preview mode)

Admin screens can be viewed with sample data and no PHP session:

- Serve the site on `localhost` port **5500** or **5501** (VS Code Live Server, or `php -S localhost:5500 -t public`), or add `?preview=1` to an admin page URL on `localhost`.
- Preview only works on `localhost`/`127.0.0.1` and only for `/admin/` pages; it can never turn on for a deployed site.
- Changes stay in that browser tab. Use **Exit preview** (top bar or login page) to return to the real sign-in.

For each changed page, check light and dark mode, a 360px-wide window, keyboard navigation, and that the browser console shows no errors.

## Before a release

Run `database/verify_schema.sql`, test owner AI controls, and test owner knowledge upload/reindex/delete with a PDF, DOCX, TXT, CSV, a malformed file and an oversized file. For a configured development environment, follow the AI migration and smoke-check procedure in [SUPABASE_OPERATIONS.md](../docs/SUPABASE_OPERATIONS.md). Restore any temporary AI setting before ending the test and inspect only privacy-minimized audit metadata.

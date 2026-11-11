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

Sign in with test accounts and verify role restrictions. Publish a product and find it in the public catalog. Complete a POS sale, verify its receipt and sales history, and confirm stock decreases and an audit record is created. Check the dashboard and daily cash summary, customer and warranty screens, contact details and read-only reviews. Confirm removed pages and API endpoints return 404. Checkout no longer posts accounting journals. Restore temporary development data afterwards.

## Screen check without a database (preview mode)

Admin screens can be viewed with sample data and no PHP session:

- Serve the site on `localhost` port **5500** or **5501** (VS Code Live Server, or `php -S localhost:5500 -t public`), or add `?preview=1` to an admin page URL on `localhost`.
- Preview only works on `localhost`/`127.0.0.1` and only for `/admin/` pages; it can never turn on for a deployed site.
- Changes stay in that browser tab. Use **Exit preview** (top bar or login page) to return to the real sign-in.

For each changed page, check light and dark mode, a 360px-wide window, keyboard navigation, and that the browser console shows no errors.

## Before a release

Run `database/verify_schema.sql`, test owner AI controls, and test owner knowledge upload/reindex/delete with a PDF, DOCX, TXT, CSV, a malformed file and an oversized file. For a configured development environment, follow the AI migration and smoke-check procedure in [SUPABASE_OPERATIONS.md](../docs/SUPABASE_OPERATIONS.md). Restore any temporary AI setting before ending the test and inspect only privacy-minimized audit metadata.

# Supabase operations

## Connection

Use the database connection values from Supabase Dashboard > Project Settings > Database in the local `.env`. Prefer the session pooler host when the application host has no IPv6 support. Keep `DB_SSLMODE=require`.

Run `database/schema.sql` once for a new project, then run `database/seed.sql`. Apply files in `database/migrations/` in filename order after the base schema:

| Migration | Adds |
|---|---|
| `001_rag_foundation.sql` | pgvector knowledge base, AI audit events, private knowledge bucket |
| `002_ai_rate_limit.sql` | Public chatbot rate-limit column and index |
| `003_ai_staff_controls.sql` | Staff AI request mode and draft type |
| `004_repairs_admin_finance.sql` | Repair parts and payments, chart of accounts, balanced journals, expenses, role permissions, warranty claims, customer tags |
| `005_permission_features.sql` | Lets role permissions cover dashboard, sales, inventory and website |
| `006_standard_accounts_for_new_businesses.sql` | Gives every business (including new ones) the standard accounts that POS and repairs post to |
| `007_business_timestamps.sql` | Backfills missing business timestamps and maintains update timestamps |

Name new migrations `NNN_short_description.sql` with the next number, make them safe to run twice (`if not exists`, `on conflict do nothing`, `drop … if exists`), never rewrite existing rows without a backup plan, and add a check for the new objects to `database/verify_schema.sql`. Record the migration in the table above and in [CHANGELOG.md](CHANGELOG.md).

Never commit `.env`, database passwords, service-role keys, or Gemini keys. `.env.example` lists every required setting without real values.

## Deployment check

From the Supabase SQL Editor, run `database/verify_schema.sql` after the schema, seed, or migration changes. It reports missing tenant columns, RLS, indexes, and the seeded owner account. Resolve every failing row before deployment.

The PHP host needs PHP 8.1+, `pdo_pgsql`, `curl`, `mbstring`, `fileinfo`, `zip`, and the `pdftotext` binary for PDF knowledge uploads. Set `APP_DEBUG=false` in production.

### AI migration and smoke check

After applying `003_ai_staff_controls.sql`, confirm `ai_audit_events` has `request_mode` and `draft_type` plus `idx_ai_audit_events_business_mode_date`. Run the AI smoke check only in development or another approved non-production environment:

1. Sign in with an approved owner account and read the current AI settings.
2. Verify one staff lookup and all four copy-only draft types. Confirm a draft returns no sources and creates no ERP record.
3. Temporarily disable the staff assistant, verify the endpoint returns `403`, and immediately restore the original setting.
4. Ask the public chatbot for stock availability and verify it does not reveal an exact quantity.
5. Inspect only `channel`, outcome, request mode, draft type, tool name, and retrieval count in `ai_audit_events`.

Do not print or export prompts, answers, session cookies, secrets, or customer data while testing. The unavailable-model fallback is covered by automated fallback handling; do not invalidate a live API key to test it.

## Storage

Create the private `msmease-ai-knowledge` bucket through the migration. Files are uploaded only by the PHP backend with the service-role key. Do not expose direct browser upload credentials or make this bucket public.

## Rotation and recovery

Rotate a database password, Gemini API key, or Supabase service-role key in its provider dashboard, update the host secret store, restart PHP workers, and run the database and AI smoke checks. Revoke the old secret after the new deployment succeeds.

Use Supabase backups and point-in-time recovery according to the project plan. Test restoration in a separate project before relying on it for production recovery.

## Integration checks

Product, POS, inventory, repair, warranty, customer, website and dashboard endpoints are implemented. After a migration or a change to those modules, run the live smoke checklist in [tests/README.md](../tests/README.md) against a development database and remove the temporary records it creates.

Migration 007 uses the parent sale creation time for existing sale items and the parent journal entry time for journal lines; for settings and role permissions it uses the existing update time as an approximation because their original creation time was not recorded. The migration does not overwrite timestamps already populated.

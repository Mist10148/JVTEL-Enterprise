# Supabase operations

## Connection

Use the database connection values from Supabase Dashboard > Project Settings > Database in the local `.env`. Prefer the session pooler host when the application host has no IPv6 support. Keep `DB_SSLMODE=require`.

Run `database/schema.sql` once for a new project, then run `database/seed.sql`. Apply files in `database/migrations/` in filename order after the base schema:

| Migration | Adds |
|---|---|
| `001_rag_foundation.sql` | pgvector knowledge base, AI audit events, private knowledge bucket (unused on this branch) |
| `002_ai_rate_limit.sql` | Public chatbot rate-limit column and index (unused on this branch) |
| `003_ai_staff_controls.sql` | Staff AI request mode and draft type (unused on this branch) |
| `004_repairs_admin_finance.sql` | Repair parts and payments, chart of accounts, balanced journals, expenses, role permissions, warranty claims, customer tags |
| `005_permission_features.sql` | Lets role permissions cover dashboard, sales, inventory and website |
| `006_standard_accounts_for_new_businesses.sql` | Gives every business (including new ones) the standard accounts that POS and repairs post to |
| `007_business_timestamps.sql` | Backfills missing business timestamps and maintains update timestamps |
| `008_public_chat_reviews.sql` | Adds explicit review records for public chatbot content (unused on this branch) |

Name new migrations `NNN_short_description.sql` with the next number, make them safe to run twice (`if not exists`, `on conflict do nothing`, `drop … if exists`), never rewrite existing rows without a backup plan, and add a check for the new objects to `database/verify_schema.sql`. Record the migration in the table above and in [CHANGELOG.md](CHANGELOG.md).

Never commit `.env`, database passwords, service-role keys, or Gemini keys. `.env.example` lists every required setting without real values.

## Deployment check

From the Supabase SQL Editor, run `database/verify_schema.sql` after the schema, seed, or migration changes. It reports missing tenant columns, RLS, indexes, and the seeded owner account. Resolve every failing row before deployment.

The PHP host needs PHP 8.1+, `pdo_pgsql`, `curl` and `mbstring`. Set `APP_DEBUG=false` in production.

### Chatbot smoke check

The chatbots need no extra tables or migrations: they read the existing `businesses`, `faqs`, `categories`, `products` and `sales` tables (see [How the chatbot works](AI_ARCHITECTURE.md)). With `GEMINI_API_KEY` set in a development environment:

1. Ask the public chatbot for store hours and for a published product's price.
2. Ask the public chatbot for a product's stock and confirm it says only "in stock" or "out of stock".
3. Sign in as a cashier and ask the staff assistant about a product's stock (it gives a count) and about today's sales (it does not know).

## Rotation and recovery

Rotate a database password, Gemini API key, or Supabase service-role key in its provider dashboard, update the host secret store, restart PHP workers, and run the database and AI smoke checks. Revoke the old secret after the new deployment succeeds.

Use Supabase backups and point-in-time recovery according to the project plan. Test restoration in a separate project before relying on it for production recovery.

## Integration checks

Product, POS, inventory, repair, warranty, customer, website and dashboard endpoints are implemented. After a migration or a change to those modules, run the live smoke checklist in [tests/README.md](../tests/README.md) against a development database and remove the temporary records it creates.

Before applying migration 007, confirm a recent database backup is available. Migration 007 uses the parent sale creation time for existing sale items and the parent journal entry time for journal lines; for settings and role permissions it uses the existing update time as an approximation because their original creation time was not recorded. The migration does not overwrite timestamps already populated.

## Unused AI tables

Migrations 001, 002, 003 and 008 created `rag_documents`, `rag_chunks`, `ai_audit_events`, `public_chat_reviews` and the private `msmease-ai-knowledge` Storage bucket for the original AI design. The simplified chatbot on this branch does not read or write them. They can stay in place; no migration removes them.

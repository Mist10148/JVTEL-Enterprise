# Supabase operations

## Connection

Use the database connection values from Supabase Dashboard > Project Settings > Database in the local `.env`. Prefer the session pooler host when the application host has no IPv6 support. Keep `DB_SSLMODE=require`.

Run `database/schema.sql` once for a new project, then run `database/seed.sql`. Apply files in `database/migrations/` in filename order after the base schema:

| Migration | What the prototype uses from it |
|---|---|
| `001_rag_foundation.sql`, `002_ai_rate_limit.sql`, `003_ai_staff_controls.sql` | Nothing |
| `004_repairs_admin_finance.sql` | `warranty_claims`, customer `tags` and `role_permissions` |
| `005_permission_features.sql` | Role permission features for dashboard, sales and inventory |
| `006_standard_accounts_for_new_businesses.sql` | Nothing |
| `007_business_timestamps.sql` | Business timestamps and update triggers |
| `008_public_chat_reviews.sql` | Nothing |
| `009_jvtel_business_update.sql` | `products.track_stock` (gadget-only stock), JVTEL categories, Cash/GCash only, the `repair_services` price list, FAQs and sample-product warranty days |
| `010_real_customer_reviews.sql` | JVTEL's real customer reviews as approved testimonials; hides the old sample review. The Home and Testimonials pages read these. |
| `011_php_sessions.sql` | The `php_sessions` table for database-stored sessions. Required on Vercel, and anywhere `SESSION_DRIVER=database`. |
| `012_jvtel_contact_links.sql` | Sets the provided JVTEL Facebook page and its matching Messenger destination when the profile still has empty or generic placeholder links; preserves custom links. |

| `20261108_bank_reconciliation.sql` | Nothing |

Apply every migration anyway, in filename order, so the database matches `database/verify_schema.sql` and later migrations. The tables the prototype does not use can stay empty.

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

Rotate a database password, Gemini API key, or Supabase service-role key in its provider dashboard, update the host secret store, restart PHP workers, and run the database and chatbot smoke checks. Revoke the old secret after the new deployment succeeds.

Use Supabase backups and point-in-time recovery according to the project plan. Test restoration in a separate project before relying on it for production recovery.

## Integration checks

Product, POS, inventory, warranty, customer, settings, staff and dashboard endpoints are implemented. After a migration or a change to those modules, run the live smoke checklist in [tests/README.md](../tests/README.md) against a development database and remove the temporary records it creates.

Before applying migration 009, take a backup. It updates seeded rows: FAQ answers, category names, the `payment_methods` setting and sample products' warranty days. It marks products outside Smartphones and Tablets as untracked only the first time it runs, so later choices in Inventory are kept. FAQs and the repair price list are not in `seed.sql`; they come from 009.

Before applying migration 007, confirm a recent database backup is available. Migration 007 uses the parent sale creation time for existing sale items; for settings and role permissions it uses the existing update time as an approximation because their original creation time was not recorded. The migration does not overwrite timestamps already populated.

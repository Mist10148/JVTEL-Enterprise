# Supabase operations

## Connection

Use the database connection values from Supabase Dashboard > Project Settings > Database in the local `.env`. Prefer the session pooler host when the application host has no IPv6 support. Keep `DB_SSLMODE=require`.

Run `database/schema.sql` once for a new project, then run `database/seed.sql`. Apply files in `database/migrations/` in filename order after the base schema.

Never commit `.env`, database passwords, service-role keys, or Gemini keys. `.env.example` lists every required setting without real values.

## Deployment check

From the Supabase SQL Editor, run `database/verify_schema.sql` after the schema, seed, or migration changes. It reports missing tenant columns, RLS, indexes, and the seeded owner account. Resolve every failing row before deployment.

The PHP host needs PHP 8.1+, `pdo_pgsql`, `curl`, `mbstring`, `fileinfo`, `zip`, and the `pdftotext` binary for PDF knowledge uploads. Set `APP_DEBUG=false` in production.

## Storage

Create the private `msmease-ai-knowledge` bucket through the migration. Files are uploaded only by the PHP backend with the service-role key. Do not expose direct browser upload credentials or make this bucket public.

## Rotation and recovery

Rotate a database password, Gemini API key, or Supabase service-role key in its provider dashboard, update the host secret store, restart PHP workers, and run the database and AI smoke checks. Revoke the old secret after the new deployment succeeds.

Use Supabase backups and point-in-time recovery according to the project plan. Test restoration in a separate project before relying on it for production recovery.

## CJ integration gates

The product, POS, and dashboard endpoints are placeholders in this repository. Their data-to-screen integration review remains open until their owners provide implementations for CJ to review.

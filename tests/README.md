# AI tests

Run `php tests/rag_chunk_test.php` and `php tests/ai_policy_test.php` in the PHP runtime to check chunking, AI request validation, draft safety, and role-tool isolation. Use `docs/ai-evals.jsonl` for manual Gemini evaluation after migrations and credentials are available.

Before release, exercise each evaluation case through both AI endpoints, run `database/verify_schema.sql`, test owner AI controls, and test owner upload/reindex/delete with a PDF, DOCX, TXT, CSV, malformed file, and oversized file.

For a configured development environment, follow the AI migration and smoke-check procedure in [SUPABASE_OPERATIONS.md](../docs/SUPABASE_OPERATIONS.md). Restore any temporary AI setting before ending the test and inspect only privacy-minimized audit metadata.

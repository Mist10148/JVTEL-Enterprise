# AI tests

Run `php tests/rag_chunk_test.php` in the PHP runtime to check chunking. Use `docs/ai-evals.jsonl` for manual Gemini evaluation after migrations and credentials are available.

Before release, exercise each evaluation case through both AI endpoints, run `database/verify_schema.sql`, and test owner upload/reindex/delete with a PDF, DOCX, TXT, CSV, malformed file, and oversized file.

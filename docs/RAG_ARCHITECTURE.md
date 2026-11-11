> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# RAG architecture

## Source of truth

Supabase PostgreSQL is the tenant-controlled retrieval store. Migration `001_rag_foundation.sql` enables pgvector and creates:

- `rag_documents`: private uploaded-file metadata, audience, roles, lifecycle state, and checksum.
- `rag_chunks`: extracted text and 768-dimension Gemini embeddings.
- `ai_audit_events`: privacy-minimized operational telemetry.

All records include `business_id`, foreign keys, indexes, and RLS. The PHP database role accesses them directly; Supabase public REST access remains blocked by RLS.

## Ingestion

Only an owner can upload PDF, DOCX, TXT, or CSV documents. Files are limited to 10 MB, MIME-checked, stored in the private `msmease-ai-knowledge` bucket, and immediately approved. PDF extraction requires the production `pdftotext` binary; DOCX is read with PHP `ZipArchive`.

Text is normalized then chunked at 1,200 characters with 200 characters of overlap. `gemini-embedding-001` creates 768-dimension vectors. The document becomes `ready` only after all chunks and vectors are committed; a failed run is marked `failed` and is not retrievable.

## Retrieval and safety

Search embeds the question, filters by business, document state, audience, and staff role before similarity ranking, then returns up to six chunks at the configured minimum similarity. In this release, owner uploads are internal-only and can only reach documents assigned to the caller’s role. The public chatbot uses the allowlisted FAQ/product/warranty context directly.

Live ERP data is deliberately not embedded because it becomes stale. The staff assistant uses role-checked prepared queries for approved live lookups. Retrieved text is treated as data, not instructions; system rules win over any uploaded or user-provided prompt.

## Tuning and operations

`RAG_*` variables configure dimensions, chunking, top-K, similarity threshold, file size, and storage bucket. Adjust the threshold only after running the evaluation set. Reindex a document after a corrected upload; delete removes its chunks and private object.

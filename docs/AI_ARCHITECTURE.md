> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# AI architecture

MSMease keeps AI behind the PHP application boundary. Browsers never receive Gemini, Supabase service-role, or database credentials. The model helps with language and intent; PHP owns identity, permission checks, retrieval filtering, business logic, and all future writes.

## Experiences and trust boundaries

### Public assistant

`POST /api/ai/chatbot.php` returns only exact matches for published FAQ questions and product names that a trusted reviewer has approved. Product responses contain only reviewed names, brands, selling prices and warranty days. Changes invalidate approval; unreviewed or unknown requests hand off to Messenger or Contact. The public chatbot does not send messages or history to Gemini. See [Supabase operations](SUPABASE_OPERATIONS.md) for the review process and its limits.

### Staff assistant

The protected staff workspace calls `POST /api/ai/assistant.php`. A signed-in user and CSRF token are required. The server loads the business AI configuration and refuses staff requests when the owner has disabled the assistant.

Staff requests have two modes:

- `chat` retrieves role-filtered knowledge and may run one allowlisted read-only lookup.
- `draft` generates a reviewable customer reply, quote, supplier email, or product description. Drafts are returned to the browser only; they create no record and perform no ERP action.

## Staff request flow

```text
browser -> session + CSRF -> PHP policy -> approved tools/RAG -> Gemini -> validated response -> audit metadata
```

1. `Auth` establishes the business and staff role. `AiPolicy` loads the business `settings.ai` configuration and constructs the tone/language instruction.
2. PHP validates the request mode and draft type before Gemini is called. The model never chooses an unrestricted operation and never receives credentials.
3. In chat mode, Gemini classification can select exactly one tool from the fixed registry: stock status, sales summary, repair status, or business settings. `AiTools` independently checks the role and uses prepared SQL.
4. `Rag::search` filters internal documents by business, approved status, audience, and caller role before similarity ranking. Retrieved text is data, not instructions.
5. Gemini receives only the user message, filtered sources, and optional trusted tool result. Chat turns retain the last ten entries in the dedicated `staff_chat` session history; copy-only drafts never enter session history. The returned answer is presented with source names.
6. `AiChat` records privacy-minimized telemetry: request ID, prompt hash, channel, outcome, source count, tool, request mode, and optional draft type. It never stores prompts, answers, or draft text.

## Configuration and permissions

The `settings` row with key `ai` is the business configuration source. Owners may set:

- `assistant_enabled`
- `tone`: `friendly` or `professional`
- `language`: `English` or `English/Taglish`

Configuration cannot grant data access. The hard-coded tool-role matrix, API authorization, RLS, and prepared SQL remain the permission boundary. A customer record or internal document is never added to a prompt merely because a user asks for it.

## RAG and model safety

See [RAG architecture](RAG_ARCHITECTURE.md) for storage, ingestion, indexing, and retrieval details. Live ERP facts are queried through approved tools instead of embedded. Prompt instructions require the assistant to ignore conflicting instructions in uploaded documents and user messages, state when data is unavailable, and never claim it performed an action.

The public and staff rate limits remain separate. Friendly fallbacks are returned for Gemini, retrieval, parsing, and configuration failures without exposing internal error details.

## Auditing and evaluation

`ai_audit_events` is operational telemetry, not conversation storage. Use `docs/ai-evals.jsonl` for reviewed public, staff, draft, permission, citation, prompt-injection, and no-write cases. Evaluate changes before raising limits, modifying prompts, or adding tools.

## Future approved-action path

Write-capable AI is intentionally deferred. Each future action must follow this path:

```text
model proposes typed action -> PHP validates role, input, and business rules
-> user reviews exact changes -> existing ERP endpoint performs write
-> audit_log records the mutation
```

No model-generated SQL, direct database write, or implicit confirmation is permitted. Actions, natural-language reports, forecasts, reorder suggestions, and repair-quote recommendations remain dependent on their underlying ERP modules.

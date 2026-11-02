# AI architecture

MSMease has two server-side Gemini experiences. The browser never receives Gemini or Supabase service-role credentials.

## Public assistant

`POST /api/ai/chatbot.php` accepts a message and returns `answer`, `sources`, `handoff`, and `request_id`. PHP builds context from published FAQs and products only, with stock reduced to an in-stock/out-of-stock label. Approved public knowledge documents may supplement that context.

The prompt instructs Gemini to answer only from trusted context, refuse private or unavailable requests, and direct visitors to Messenger or Contact when it cannot answer. PHP keeps the last ten turns in the session and enforces 20 messages per ten minutes per session plus an anonymous hashed-IP backstop.

## Staff assistant

`POST /api/ai/assistant.php` requires a signed-in user and CSRF token. It retrieves only internal documents whose role list includes the caller. A structured Gemini classification may select one fixed PHP lookup: stock status, today's sales summary, repair status, or business settings.

PHP validates the classification and role before calling prepared SQL. Gemini never receives database credentials and never creates SQL. The assistant is read-only: it cannot create, change, or delete business records.

## Failure and observability

Gemini, retrieval, and parsing failures return a friendly fallback instead of leaking implementation errors. `ai_audit_events` stores a request ID, prompt hash, channel, outcome, source count, and selected tool; it intentionally does not store raw prompts or answers.

Use the deployment and rotation process in [SUPABASE_OPERATIONS.md](SUPABASE_OPERATIONS.md). Product, POS, and dashboard integration reviews remain CJ release gates until their feature owners finish their endpoints and screens.

> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](../FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# Dedicated AI Architecture Phase — CJ only

**Goal:** deliver a safe staff AI foundation after Phase 2 without taking ownership of unfinished ERP modules.

## CJ — Lead / AI / Database

### Module and feature checklist

- [x] Keep Gemini and all credentials server-side; document architecture and future action boundaries.
- [x] Add business AI controls for assistant enablement, tone, and language without allowing configuration to expand data access.
- [x] Build chat mode with role-safe RAG retrieval and the fixed prepared-query tool registry.
- [x] Build copy-only drafts for customer replies, quotes, supplier emails, and product descriptions.
- [x] Record privacy-minimized AI request metadata and maintain evaluation cases.
- [x] Enforce role isolation, disabled state, citations, rate limits, and no-write behavior, with prompt-injection safeguards.
- [x] Provide a protected AI workspace and reusable floating-widget module for later admin pages.

### Feature-to-screen map

| Feature | Where it appears | Status |
|---|---|---|
| Staff AI workspace | `admin/assistant.html` | New |
| Reusable launcher | Future protected admin pages | Shared |
| Owner AI controls | Assistant workspace | New |
| AI telemetry/configuration | Shared database — no direct screen | Shared |

## Completion record

Completed with local PHP/JS safety tests and a development Supabase/Gemini smoke check. Keep actions, reports, forecasts, and recommendations deferred until their dependencies are implemented and reviewed.

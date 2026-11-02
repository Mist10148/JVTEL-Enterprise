# Dedicated AI Architecture Phase — CJ only

**Goal:** deliver a safe staff AI foundation after Phase 2 without taking ownership of unfinished ERP modules.

## CJ — Lead / AI / Database

### Module and feature checklist

- [x] Keep Gemini and all credentials server-side; document architecture and future action boundaries.
- [x] Add business AI controls for assistant enablement, tone, and language without allowing configuration to expand data access.
- [x] Build chat mode with role-safe RAG retrieval and the fixed prepared-query tool registry.
- [x] Build copy-only drafts for customer replies, quotes, supplier emails, and product descriptions.
- [x] Record privacy-minimized AI request metadata and maintain evaluation cases.
- [x] Provide a protected AI workspace and reusable floating-widget module for later admin pages.
- [x] Test role isolation, prompt injection, disabled state, citations, rate limits, and no-write behavior.

### Feature-to-screen map

| Feature | Where it appears | Status |
|---|---|---|
| Staff AI workspace | `admin/assistant.html` | New |
| Reusable launcher | Future protected admin pages | Shared |
| Owner AI controls | Assistant workspace | New |
| AI telemetry/configuration | Shared database — no direct screen | Shared |

### Dependencies and handoff

- Do not create quotes, POs, reports, or forecasts through AI until their owning modules expose validated endpoints.
- Give future admin-page owners the reusable launcher module and mount instructions; they retain ownership of their pages.
- Any write-capable AI proposal requires CJ approval plus the underlying feature owner’s API and audit review.

## Completion record

Completed with local PHP/JS safety tests and a development Supabase/Gemini smoke check. Keep actions, reports, forecasts, and recommendations deferred until their dependencies are implemented and reviewed.

# AI implementation plan

## Delivered in the dedicated AI phase

- A role-safe staff assistant with RAG-backed chat and a fixed, read-only ERP tool registry.
- Copy-only drafts for customer replies, quotes, supplier emails, and product descriptions.
- Owner controls for assistant availability, tone, and language.
- A protected AI workspace plus a reusable widget module for future admin pages.
- Auditable request mode and draft-type metadata, evaluation cases, and safety tests.

## Changes by boundary

| Boundary | Change |
|---|---|
| Browser | Sends a validated chat or draft request; never receives secrets or executes a write. |
| PHP policy | Applies login, CSRF, business configuration, request validation, and prompt policy. |
| Tools | Uses role-checked prepared queries only; no raw SQL from a model. |
| RAG | Retrieves only ready internal documents permitted to the signed-in role. |
| Gemini | Produces conversational answers or text drafts from trusted, filtered context. |
| Database | Records privacy-minimized AI telemetry; existing `audit_log` remains reserved for real ERP mutations. |

## Deferred work and dependencies

- Quote creation, purchase orders, messages, and other writes wait for their feature owners’ endpoints and business-rule validation.
- Natural-language financial reports wait for Phase 3 report functions.
- Forecasts, reorder recommendations, anomaly alerts, and repair estimates wait for Phase 4 source data and review workflows.
- The reusable floating widget is mounted on future admin pages by their owners; current admin placeholders are not replaced by AI work.

## Release gates

Before release, run the PHP safety tests, RAG chunk test, and deployment schema verification. Manually test all roles, disabled configuration, CSRF rejection, each draft type, citations, unavailable-model fallback, light/dark mode, and a 360px-wide workspace. No request may write business data.

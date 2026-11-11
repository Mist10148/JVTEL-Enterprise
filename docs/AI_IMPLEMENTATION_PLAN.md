> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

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
- The floating widget is mounted on every protected admin page by the shared admin shell (`public/assets/js/admin/shell.js`), except the assistant workspace itself and the printable receipt.

## Release gates

Before release, run the PHP safety tests, RAG chunk test, and deployment schema verification. Manually test all roles, disabled configuration, CSRF rejection, each draft type, citations, unavailable-model fallback, light/dark mode, and a 360px-wide workspace. No request may write business data.

## Dedicated phase completion

The dedicated AI phase is complete once migration `003_ai_staff_controls.sql` is applied and the release gates pass. The widget is mounted by the shared admin shell after `requireUser()` succeeds, and the shell adds `ai.css` when a page does not load it. A new admin page gets the widget automatically by loading `shell.js`; it is not mounted in local preview mode.

To verify a configured development environment, apply migrations in filename order, run `database/verify_schema.sql`, then authenticate with the seeded owner account. Check settings read/update and restore the original values, one staff chat lookup, all four copy-only drafts, disabled-assistant rejection, public stock privacy, and privacy-safe `ai_audit_events` metadata. Never export prompts, answers, API keys, or customer data during this check.

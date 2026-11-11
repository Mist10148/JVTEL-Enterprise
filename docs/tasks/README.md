> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](../FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# MSMease Team Tasks

This folder explains the work for our six-person team. Read this file first, then open the phase you are working on.

| File | What it covers |
|---|---|
| [phase-1.md](phase-1.md) | MVP: public site, catalog, inventory, POS, dashboard, and public AI chatbot |
| [phase-2.md](phase-2.md) | Repairs, customers, warranty, purchasing, audit log, and staff AI assistant |
| [phase-ai.md](phase-ai.md) | CJ-only AI architecture, safe staff integration, and reusable assistant workspace |
| [phase-3.md](phase-3.md) | Accounting, reports, stock counts, permissions, and controls |
| [phase-4.md](phase-4.md) | Optional enhancements, polish, and handover |
| [CODING_GUIDE.md](CODING_GUIDE.md) | Coding rules for the whole team |

For feature details, use the [PRD](../PRD.md). This task plan explains **who owns the work**; it does not replace the PRD.

## Team and ownership

| Developer | Main responsibility | Workload |
|---|---|---|
| **CJ — Lead / AI / Database** | Architecture, Supabase/PostgreSQL, AI features, integration review, release support | Standard |
| **UX/UI Designer** | User flows, wireframes, design system, screen quality checks | Reduced |
| **Frontend Lead** | Shared layouts/components, responsive behavior, final visual polish | Reduced |
| **Sol — Full-stack Dev 1** | Public website and customer-facing functions | Standard |
| **Julia — Full-stack Dev 2** | Sales, inventory, and purchasing | Standard |
| **Czarina — Full-stack Dev 3** | Repairs, admin operations, accounting, and reports | Standard |

The remaining role labels can be replaced with real names when the team is ready.

### What ownership means

- Full-stack developers own their feature from database/API through working screen behavior.
- The UX/UI Designer decides user flow and visual direction. Ask them before changing a screen flow, component style, or layout pattern.
- The Frontend Lead owns shared UI patterns: navigation, layouts, forms, cards, tables, dialogs, themes, and responsive behavior. Ask them before changing shared UI code.
- CJ reviews integrations, AI behavior, role access, and release readiness. Ask CJ before changing AI features or cross-module behavior.
- CJ is the owner of the shared **Supabase/PostgreSQL database**: project setup, schema design, migrations, RLS, seed data, connection process, backup approach, and database review.
- When your assigned work is complete, help the Frontend Lead apply approved designs and fix mobile, accessibility, or polish issues.

### Database change process

The database is shared by every module, so coordinate changes before writing them.

1. The feature owner explains the needed table, column, index, or constraint to CJ and includes the screen/API behavior it supports.
2. CJ creates or approves the named migration. Do not edit the shared schema directly without CJ's approval.
3. CJ checks `business_id`, timestamps, foreign keys, indexes, constraints, RLS coverage, and seed-data impact.
4. The feature owner builds the API, permission checks, and screen behavior using the approved database change.
5. CJ reviews the completed feature before merge to confirm the database is safe and the feature works end-to-end.

## Phase order

| Phase | Goal | Suggested length |
|---|---|---|
| **1 — MVP** | A complete public website and a working ERP core | 3 weeks |
| **2 — Operations** | Repair-shop workflows and staff tools | 2–3 weeks |
| **AI — Dedicated architecture** | CJ-only safe AI integration after Phase 2 | 1–2 weeks |
| **3 — Finance and controls** | Accounting, reporting, and business controls | 2 weeks |
| **4 — Optional polish** | Enhancements, quality work, and deployment | Optional |

Finish Phase 1 before beginning Phase 2. Start a later phase only when the earlier phase works end-to-end.

## Simple work process

1. Read your phase section and the linked PRD requirements.
2. Check the UX/UI flow before starting a screen. Use Frontend Lead patterns instead of creating a new style.
3. Build and test the data/API and screen behavior for the feature you own.
4. Open one pull request per small feature. Ask the owner before editing another developer's module.
5. Get CJ's review for integrations and the relevant design lead's review for visible UI changes.

### How to use the phase checklists

- Each phase lists the features/modules and screens/pages owned by each person, along with a feature-to-screen map.
- Start with the module checklist. It explains the data and behavior that must work.
- Then complete the screen checklist. It explains what a user must be able to see and do.
- Tick an item only after testing it yourself. If a task depends on another module, use safe sample data until that module is ready.
- The checklist is a guide, not permission to skip the PRD. Check the linked PRD IDs when you need full business rules.
- Every protected action must be hidden in the UI **and** rejected by the API when the signed-in user lacks permission.

### Feature-to-screen map legend

Every developer section includes a **Feature-to-screen map**. Use it to find where a feature appears before starting work.

| Status | Meaning |
|---|---|
| **Existing** | The page or screen already exists in the repository. |
| **Expanded** | An existing page or screen needs additional feature work. |
| **New** | A new page or screen must be created. |
| **Shared** | The feature appears across multiple existing pages or screens. |

`Shared database — no direct screen` means the work supports every module but does not have its own user-facing page.

## Definition of done

A task is done only when all of the following are true:

- The feature works from data to screen, not just as a mockup.
- Role access is correct; users cannot open actions or data they should not see.
- The screen follows the approved UX/UI flow and shared frontend patterns.
- It works in light and dark mode and on a 360px-wide phone screen.
- The browser console and PHP error log have no new errors.
- The pull request was reviewed and merged.

## Getting help

- Stuck for more than 30 minutes? Send the team your error, screenshot, and what you already tried.
- Unsure what a feature should do? Read the [PRD](../PRD.md), then ask the feature owner.
- Do not silently rewrite another developer's area. Coordinate with the owner first.

# MSMease Team Tasks

This folder explains the work for our six-person team. Read this file first, then open the checklist.

| File | What it covers |
|---|---|
| [prototype-tasks.md](prototype-tasks.md) | Everything in the school prototype, by owner: public site, catalog, inventory, POS, receipts, dashboard, customers, warranty, sign-in, read-only staff directory, settings, and chatbots |
| [CODING_GUIDE.md](CODING_GUIDE.md) | Coding rules for the whole team |

For feature details, use the [PRD](../PRD.md). This task plan explains **who owns the work**; it does not replace the PRD.

## Team and ownership

| Developer | Main responsibility | Workload |
|---|---|---|
| **Carlos John C. Aristoki — Lead / AI / Database** | Architecture, Supabase/PostgreSQL, AI features, integration review, release support | Standard |
| **Aisha Jannah F. Ayo — UX/UI Designer** | User flows, wireframes, design system, screen quality checks | Reduced |
| **Jake S. Occeña — Frontend implementation** | Shared layouts/components, responsive behavior, final visual polish | Reduced |
| **Sol Vincent C. Sartaguda — Full-stack Dev 1** | Public website, customers, and warranty | Standard |
| **Julia D. Zacal — Full-stack Dev 2** | Products, inventory, POS, and receipts | Standard |
| **Czarina A. Maningo — Full-stack Dev 3** | Login, dashboard, settings, and read-only staff directory | Standard |

### What ownership means

- Full-stack developers own their feature from database/API through working screen behavior.
- Aisha Jannah F. Ayo decides user flow and visual direction. Ask her before changing a screen flow, component style, or layout pattern.
- Jake S. Occeña owns shared UI patterns: navigation, layouts, forms, cards, tables, dialogs, themes, and responsive behavior. Ask him before changing shared UI code.
- Carlos John C. Aristoki reviews integrations, AI behavior, role access, and release readiness. Ask him before changing AI features or cross-module behavior.
- Carlos John C. Aristoki is the owner of the shared **Supabase/PostgreSQL database**: project setup, schema design, migrations, RLS, seed data, connection process, backup approach, and database review.
- When your assigned work is complete, help Jake S. Occeña apply approved designs and fix mobile, accessibility, or polish issues.

### Database change process

The database is shared by every module, so coordinate changes before writing them.

1. The feature owner explains the needed table, column, index, or constraint to Carlos John C. Aristoki and includes the screen/API behavior it supports.
2. Carlos John C. Aristoki creates or approves the named migration. Do not edit the shared schema directly without his approval.
3. Carlos John C. Aristoki checks `business_id`, timestamps, foreign keys, indexes, constraints, RLS coverage, and seed-data impact.
4. The feature owner builds the API, permission checks, and screen behavior using the approved database change.
5. Carlos John C. Aristoki reviews the completed feature before merge to confirm the database is safe and the feature works end-to-end.

## Scope

The school prototype is one phase: a complete public website and a small, working sales and inventory system. Finish and test the unticked items in [prototype-tasks.md](prototype-tasks.md) before adding anything new.

## Simple work process

1. Read your section of the checklist and the linked PRD requirements.
2. Check Aisha Jannah F. Ayo's UX/UI flow before starting a screen. Use Jake S. Occeña's frontend patterns instead of creating a new style.
3. Build and test the data/API and screen behavior for the feature you own.
4. Open one pull request per small feature. Ask the owner before editing another developer's module.
5. Get Carlos John C. Aristoki's review for integrations and the relevant design lead's review for visible UI changes.

### How to use the checklist

- The checklist lists the features/modules and screens/pages owned by each person, along with a feature-to-screen map.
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

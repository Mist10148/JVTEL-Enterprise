> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](../FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# Phase 4 — Optional Enhancements and Polish Checklist

**Goal:** improve quality, accessibility, performance, offline support, and long-term reuse after the core system works reliably.

Do security, accessibility, performance, and deployment work before optional extras.

## CJ — Lead / AI / Database

### Module and feature checklist

- [ ] Build reorder forecasts from approved sales/stock calculations and label them as suggestions.
- [ ] Build smart repair quote suggestions from similar past jobs; technician can accept or change them.
- [ ] Build anomaly alerts for unusual voids, stock adjustments, below-cost sales, and cash differences.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Optional-feature database changes | Shared database — no direct screen | Shared |
| Reorder forecasts and anomaly alerts | Dashboard | Expanded |
| Smart repair quote | Repair Job | Expanded |
| Deployment/backup handover | Documentation — no direct screen | Shared |

### Screen checklist

- [ ] **AI alerts/reorder widgets:** show reason, source data summary, date, priority, empty state, and safe action link.
- [ ] **Smart repair quote:** show historical suggestion as editable advice, never as an automatic price.

## UX/UI Designer

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Accessibility and usability review | All public pages and shared ERP screens | Shared |
| Final visual QA | All public pages and shared ERP screens | Shared |

## Frontend Lead

### Module and feature checklist

- [ ] Build installable PWA metadata and service-worker caching for safe static assets/screens.
- [ ] Build offline POS queue with a clear pending state; stock is not confirmed until server sync succeeds.
- [ ] Improve mobile performance, image loading, layout stability, and accessibility issues from design QA.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Installable/offline app behavior | POS and shared ERP screens | Expanded |
| Performance/accessibility polish | All public pages and shared ERP screens | Shared |
| Final component cleanup | Shared layouts and controls | Shared |

### Screen checklist

- [ ] **Offline POS:** show online/offline state, pending count, retry/sync result, and failed-sync message.
- [ ] **All shared screens:** keyboard use, visible focus, contrast, responsive behavior, and loading/empty/error states.

## Sol — Full-stack Dev 1 — Loyalty and customer experience

### Module and feature checklist

- [ ] Build loyalty points earning, history, balance, and redemption with CJ-approved data changes.
- [ ] Apply points only according to configured business rules and record every points change.
- [ ] Improve customer-facing flows based on approved UX/UI feedback.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Loyalty balance and history | Customer Profile | Expanded |
| Loyalty redemption | POS | Expanded |
| Customer experience improvements | Customer Profile, public customer pages | Expanded |

### Screen checklist

- [ ] **Customer Profile:** points balance, history, clear explanation, and authorized adjustment controls.
- [ ] **POS:** customer points display, use-points option, confirmation, updated total, and insufficient-points message.

## Julia — Full-stack Dev 2 — Notifications and inventory improvements

### Module and feature checklist

- [ ] Build SMS/email notifications for approved repair events with settings, logging, and failed-send handling.
- [ ] Build notification preferences by event/role using CJ-approved data changes.
- [ ] Improve inventory/POS responsiveness with larger product lists and branch-related support where assigned.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| SMS/email preferences | Notification Settings | New |
| Repair-ready notifications | Repair Job | Expanded |
| Large-catalog performance | Inventory, POS | Expanded |

### Screen checklist

- [ ] **Notification Settings:** event toggles, channel choice, test-send action, recent-send list, validation, and error feedback.
- [ ] **Inventory/POS:** responsive search/filter/pagination behavior with many products.

## Czarina — Full-stack Dev 3 — Multi-branch and final controls

### Module and feature checklist

- [ ] Build branch records, per-branch stock, staff default branch, and transfer records with CJ-approved migrations.
- [ ] Build optional batch/expiry fields behind a module setting.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Branch selection | Branch Switcher | New |
| Per-branch stock view | Inventory | Expanded |
| Stock transfer | Stock Transfer | New |
| Batch/expiry controls | Inventory product controls | Expanded |
| Security review | All protected ERP screens and APIs | Shared |

### Screen checklist

- [ ] **Branch Switcher:** visible current branch, allowed branch choices, safe loading/error state.
- [ ] **Stock Transfer:** source/destination, products, quantities, validation, confirmation, and transfer history.
- [ ] **Batch/Expiry:** show fields only when enabled; validate dates and show expiry information clearly.

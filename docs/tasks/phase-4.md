# Phase 4 — Optional Enhancements and Polish Checklist

**Goal:** improve quality, accessibility, performance, offline support, and long-term reuse after the core system works reliably.

Do security, accessibility, performance, and deployment work before optional extras.

## CJ — Lead / AI / Database

### Module and feature checklist

- [ ] Review migrations and database impact for loyalty, branches, transfers, batch/expiry, and alert data.
- [ ] Build reorder forecasts from approved sales/stock calculations and label them as suggestions.
- [ ] Build smart repair quote suggestions from similar past jobs; technician can accept or change them.
- [ ] Build anomaly alerts for unusual voids, stock adjustments, below-cost sales, and cash differences.
- [ ] Complete production Supabase/PostgreSQL checks: environment values, RLS, least-privilege access, backup/recovery process, and migration record.
- [ ] Prepare deployment and handover documentation, including database setup/recovery steps and AI key rotation.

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

### Test and handoff checklist

- [ ] Test missing/no-history data, incorrect AI response fallback, and role restrictions.
- [ ] Lead release review with all owners before deployment.

## UX/UI Designer

### Module and feature checklist

- [ ] Review major customer and employee journeys for clarity and unnecessary steps.
- [ ] Review keyboard navigation, focus visibility, contrast, labels, image text, and error messages.
- [ ] Create final visual QA list ordered by user impact.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Accessibility and usability review | All public pages and shared ERP screens | Shared |
| Final visual QA | All public pages and shared ERP screens | Shared |

### Screen checklist

- [ ] Check every public page plus Login, POS, Repair Intake, Inventory, Dashboard, Reports, and Settings on phone and desktop.

### Test and handoff checklist

- [ ] Record issues with screenshot, affected screen, severity, and recommended fix.
- [ ] Approve final visible design before handover.

## Frontend Lead

### Module and feature checklist

- [ ] Build installable PWA metadata and service-worker caching for safe static assets/screens.
- [ ] Build offline POS queue with a clear pending state; stock is not confirmed until server sync succeeds.
- [ ] Improve mobile performance, image loading, layout stability, and accessibility issues from design QA.
- [ ] Review shared UI for final consistency and remove duplicate patterns where safe.

### Feature-to-screen map

| Feature or module | Where it appears | Screen status |
|---|---|---|
| Installable/offline app behavior | POS and shared ERP screens | Expanded |
| Performance/accessibility polish | All public pages and shared ERP screens | Shared |
| Final component cleanup | Shared layouts and controls | Shared |

### Screen checklist

- [ ] **Offline POS:** show online/offline state, pending count, retry/sync result, and failed-sync message.
- [ ] **All shared screens:** check keyboard use, focus, contrast, responsive behavior, loading/empty/error states.

### Test and handoff checklist

- [ ] Test POS with network off then restored; verify no duplicate sale is created during sync.
- [ ] Check main pages with mobile performance tools and manual phone testing.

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

### Test and handoff checklist

- [ ] Test first purchase, repeat purchase, redemption, cancellation/refund effect, and unauthorized changes.
- [ ] Ask CJ to review data integrity and design leads to review customer/POS presentation.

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

### Test and handoff checklist

- [ ] Test disabled notifications, missing recipient contact, provider failure, and safe retry/logging behavior.
- [ ] Confirm no notification API key is exposed to browser code.

## Czarina — Full-stack Dev 3 — Multi-branch and final controls

### Module and feature checklist

- [ ] Build branch records, per-branch stock, staff default branch, and transfer records with CJ-approved migrations.
- [ ] Build optional batch/expiry fields behind a module setting.
- [ ] Support accounting/security review: verify business boundaries, role checks, CSRF/state-changing requests, and validation.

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

### Test and handoff checklist

- [ ] Test transfer cannot exceed source stock and cannot affect another business's data.
- [ ] Test module-off behavior hides controls and rejects the related API action.
- [ ] Ask CJ to review database/security behavior and design leads to review new screens.

## Phase 4 release checklist

- [ ] The public site and key ERP journeys work on a phone over a normal mobile connection.
- [ ] High-priority accessibility and performance findings are fixed.
- [ ] Production configuration has no test credentials or exposed keys.
- [ ] Database backup/recovery and deployment steps are documented.
- [ ] The owner receives a simple user guide for selling, adding stock, and creating a repair job.

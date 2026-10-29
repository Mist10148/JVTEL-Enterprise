# Phase 4 — Extras and polish

**Goal:** features that make MSMease stand out, plus the final clean-up before handing it to JVTEL.

This phase is **optional**. Pick tasks in the order of the table below — the polish and deployment tasks matter more than the extra features.

> **Need a live URL for the final project?** Do [P4-AI-04 Deployment](#p4-ai-04--deployment-and-handover) right after Phase 1 instead of waiting for this phase.

## Overview

| Priority | Person | Task |
|----------|--------|------|
| 1 | FS-AI | P4-AI-04 Deployment and handover |
| 1 | BE-1 + BE-2 | P4-BE1-01 / P4-BE2-01 Security review |
| 1 | FE-1 | P4-FE1-01 Accessibility review |
| 1 | FE-2 | P4-FE2-01 Performance review |
| 2 | FS-AI | P4-AI-01 Reorder forecasting · P4-AI-02 Smart repair quotes · P4-AI-03 Anomaly alerts |
| 2 | FE-3 | P4-FE3-01 Installable app (PWA) and offline POS |
| 2 | BE-2 + FE-1 | P4-BE2-02 / P4-FE1-02 SMS & email notifications |
| 3 | BE-2 + FE-1 | P4-BE2-03 / P4-FE1-03 Loyalty points |
| 3 | BE-1 + FE-2 | P4-BE1-02 / P4-FE2-02 Multi-branch, transfers, batch & expiry |

---

## FS-AI — Fullstack + AI

### P4-AI-01 · Reorder forecasting

**PRD:** AI-16 · **Files:** `public/api/ai/forecast.php` (new), dashboard widget (with FE-3)

- [ ] For each product, compute average daily sales over the last 30 / 90 days with SQL (no AI needed for the math).
- [ ] Days of stock left = `stock_qty / average daily sales`. Flag items with less than 14 days left.
- [ ] Use Gemini only to **explain** the list in plain words ("iPhone 15 will run out in about 6 days — order 4 more").
- [ ] "Create draft PO" button uses P3-BE2-04.

**Done when:** the dashboard shows a "Reorder soon" list with reasons.

### P4-AI-02 · Smart repair quotes

**PRD:** AI-16 · **Files:** `public/api/ai/assistant.php`

- [ ] Given device + problem, look up past jobs with similar device/problem (SQL `ILIKE`) and their final price and parts.
- [ ] Gemini suggests an estimate range based **only** on those past jobs. Show it as a suggestion the technician can accept or change.

**Done when:** intake shows "Similar past repairs: ₱1,500–₱2,000".

### P4-AI-03 · Anomaly alerts

**PRD:** AI-16 · **Files:** `public/api/ai/alerts.php` (new)

- [ ] Simple rules first (no AI): many voids by one user in a day, stock adjustments bigger than X, sales at a price below cost, end-of-day cash difference above ₱500.
- [ ] Show alerts on the owner's dashboard. Gemini can write the short summary.

**Done when:** voiding 3 sales in a day creates an alert for the owner.

### P4-AI-04 · Deployment and handover

**Files:** `docs/DEPLOYMENT.md` (new), `README.md`

- [ ] Choose hosting that supports PHP 8.1 with `pdo_pgsql` and `curl` (e.g. a free PHP host or a small VPS). Point the web root to `public/`.
- [ ] Production `.env`: `APP_ENV=production`, `APP_DEBUG=false`, new strong owner password, new Gemini key.
- [ ] HTTPS on, and set the session cookie `secure` flag in production.
- [ ] Write `docs/DEPLOYMENT.md` with every step, so someone else can repeat it.
- [ ] Short user guide for JVTEL staff (how to sell, add stock, create a repair job) — screenshots help.

**Done when:** the live site works on a phone over mobile data and the guide is in the repo.

---

## BE-1 — Backend

### P4-BE1-01 · Security review (with BE-2)

**PRD:** §8 Security

Split the API files between BE-1 and BE-2 and check each one against this list:
- [ ] Every query uses prepared statements and filters by `business_id`.
- [ ] Every staff endpoint has the right `requireRole` / `requirePermission`.
- [ ] Every POST/PUT/DELETE by staff calls `Auth::checkCsrf()`.
- [ ] Public endpoints never return cost, profit, customer contact info, or internal notes.
- [ ] Try it yourself: change an `id` in the URL to another business's record, call staff endpoints while signed out, send wrong types (`"qty": "abc"`).
- [ ] Rate limits exist on every public POST (chatbot, inquiries, testimonials, warranty lookup).

**Done when:** every endpoint is checked off in a table in the PR description.

### P4-BE1-02 · Multi-branch, transfers, batch & expiry

**PRD:** IN-09 · **Files:** `database/migrations/p4_branches.sql`, `inventory.php`, `sales.php`

- [ ] `branches` table and a `branch_stock` table (product_id, branch_id, qty). Each user has a default branch.
- [ ] Transfers between branches (stock movement reason `transfer`, one row out, one row in).
- [ ] Batch / expiry fields for products that need them (turned on with a module toggle — JVTEL doesn't need it, other MSMEs might).

**Done when:** stock can be moved from branch A to B and each branch's POS sells only its own stock.

---

## BE-2 — Backend

### P4-BE2-01 · Security review (with BE-1)

See [P4-BE1-01](#p4-be1-01--security-review-with-be-2) — same checklist, the other half of the files.

### P4-BE2-02 · SMS and email notifications

**PRD:** RP-07, ST-08 · **Files:** `src/Notify.php` (new)

- [ ] Pick an SMS provider that works in the Philippines (e.g. Semaphore) and send a message when a repair becomes `ready`.
- [ ] Email with PHP `mail()` or the provider's API as a fallback.
- [ ] Settings for which events send notifications. Log every message sent.
- [ ] Keep API keys in `.env`.

**Done when:** marking a job "Ready" sends an SMS to the customer's phone.

### P4-BE2-03 · Loyalty points

**PRD:** CW-05

- [ ] Points earned per ₱ spent (setting), stored per customer with a history table.
- [ ] Redeem points as a discount in the POS (counts as a payment method `points` or as a discount — agree with FE-3).

**Done when:** a customer earns points on a sale and can use them on the next one.

---

## FE-1 — Frontend

### P4-FE1-01 · Accessibility review

**PRD:** §8 Accessibility

- [ ] Run Lighthouse (Chrome DevTools) on every public page and the main admin pages; fix everything below 90 in Accessibility.
- [ ] Use the whole site with **keyboard only** (Tab, Enter, Esc) — dialogs, menus and the chat must all work.
- [ ] Check color contrast in both themes.
- [ ] Every image has a useful `alt`, every input has a label.

**Done when:** Lighthouse Accessibility ≥ 90 on every page.

### P4-FE1-02 · Notification settings page

**PRD:** ST-08

- [ ] Toggles for which events send SMS/email, test-send button, and a list of recent messages.

### P4-FE1-03 · Loyalty in customer profile

**PRD:** CW-05

- [ ] Show points balance and history on the customer profile.

---

## FE-2 — Frontend

### P4-FE2-01 · Performance review

**PRD:** §8 Performance

- [ ] Compress images (WebP, max ~200 KB), add `loading="lazy"` to images below the fold, set `width` / `height` to avoid layout jumps.
- [ ] Lighthouse Performance ≥ 80 on mobile for Home and Products.
- [ ] Check the Products page with 200+ products still feels fast (add pagination to the API with BE-1 if needed).

**Done when:** Home loads in under 3 seconds on "Fast 4G" throttling.

### P4-FE2-02 · Branch features in the admin

**PRD:** IN-09

- [ ] Branch switcher in the topbar (owner/manager), branch column in inventory, transfer form.

---

## FE-3 — Frontend

### P4-FE3-01 · Installable app (PWA) and offline POS

**Files:** `public/manifest.json`, `public/service-worker.js`, `public/assets/js/admin/pos.js`

- [ ] `manifest.json` with name, icons and colors so staff can "Add to Home Screen".
- [ ] A service worker that caches the admin pages, CSS and JS.
- [ ] Offline POS: if the network is down, save the sale in IndexedDB with a "pending" badge, and send it when back online. **Show clearly** that it is pending — stock is only confirmed when the server accepts it.

**Done when:** the POS opens with Wi-Fi off, saves a sale, and syncs it when Wi-Fi is back.

### P4-FE3-02 · Loyalty in the POS

**PRD:** CW-05

- [ ] Show the customer's points in the cart and a "Use points" button.

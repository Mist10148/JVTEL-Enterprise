> **School prototype:** This document describes the original project and may mention removed or planned features. For the current branch scope, see [the prototype feature and page inventory](FEATURES_PAGES_USE_CASES.md). Removed endpoints and screens in this document are not available on this branch.

# MSMease API reference

All endpoints live in `public/api/` and answer with the same JSON shape:

```json
{ "ok": true, "data": { }, "error": null }
```

On failure `ok` is `false`, `data` is `null` and `error` is a message that is safe to show to the user. Database errors are never sent to the browser; with `APP_DEBUG=false` they become `"Something went wrong on the server"`.

## Conventions

| Topic | Rule |
|---|---|
| Sign-in | PHP session cookie from `auth/login.php`. Sessions end after `SESSION_LIFETIME` seconds without activity. |
| CSRF | Every signed-in `POST`/`PUT` must send the `X-CSRF-Token` header. `api.js` does this automatically after `requireUser()`. Missing or wrong token → `419`. |
| Permissions | Staff endpoints call `Auth::requireFeature(feature, action)`. The owner has every feature. Other roles use their defaults (below) unless the owner changes them on **Admin → Permissions**. A module switched off on that page is refused for everyone (`403`). |
| Tenancy | Staff data is always scoped to the signed-in user's `business_id`. Public endpoints use `DEFAULT_BUSINESS_ID`. |
| Money | Amounts are strings with two decimals (`"1299.00"`). Send at most two decimals; checkout works in whole centavos. |
| Status codes | `400` validation, `401` not signed in, `403` not allowed, `404` not found, `405` wrong method, `419` CSRF, `429` rate limited, `500` server error. |

## Default permissions by role

The source of truth is `Auth::defaultFeaturePermissions()` in [`src/Auth.php`](../src/Auth.php). `/api/auth/me.php` returns the resulting permissions for the signed-in user, and the admin menu hides links the user cannot open.

| Feature | Manager | Cashier | Technician | Bookkeeper |
|---|---|---|---|---|
| `dashboard` | view | — | — | view |
| `sales` (POS, history, receipts) | view, create | view, create | — | — |
| `inventory` | view, create, edit | view (no cost) | view (repair parts only, no cost) | — |
| `repairs` | view, create, edit | view, create (+ record payments) | view, create, edit (own jobs) | — |
| `customers` | view, create, edit | view, create | view | — |
| `warranties` | view, create, edit (+ approve/deny claims) | view | view, create, edit (no approve/deny) | — |
| `website` (inbox, reviews) | view, edit | — | — | — |
| `accounting` | — | — | — | view, create, edit |
| `reports` | view (no finance statements) | — | — | view |
| `audit` | view | — | — | — |
| `purchases` | view, create, edit (no module yet) | — | — | — |
| `user_management`, `settings` | owner only | | | |

`permissions.php` is owner only.

## Authentication

| Endpoint | Method | Access | Notes |
|---|---|---|---|
| `auth/login.php` | POST | Public | `{ email, password }` → `{ user, csrf_token }` |
| `auth/logout.php` | POST | Signed in | Ends the session |
| `auth/me.php` | GET | Signed in | `{ user, csrf_token, permissions }` |

## Public website

| Endpoint | Method | Notes |
|---|---|---|
| `site.php` | GET | Store details for customers (name, tagline, address, phone, email, Messenger/Facebook, hours), published FAQs, service categories |
| `products.php` | GET | Published products only. Filters: `q`, `brand`, `category_id`, `min_price`, `max_price`, `availability=in_stock\|out_of_stock`. Returns `in_stock` true/false, never quantities or cost. `?view=filters` lists brands and categories. |
| `repairs.php?job_no=…` | GET | Public repair tracker: device, status, promised date and status history |
| `warranty.php?receipt_no=…` or `?imei=…` | GET | Warranty coverage, dates and status (`active`, `expired`, `not_started`). Receipt numbers include repair job numbers. |
| `inquiries.php` | POST | Contact form: `{ name, email?, phone?, message }` (email or phone required) |
| `testimonials.php` | GET / POST | GET approved reviews (`?limit=`). POST `{ customer_name, rating 1–5, message }`, saved as pending |
| `ai/chatbot.php` | POST | `{ message }` → exact match from reviewed, published FAQs and products, or contact handoff. Rate limited. |

Public POST forms reject requests from another site's `Origin`, ignore submissions that fill the hidden `website` field, and are rate limited per visitor and per hour (`src/PublicForms.php`).

## Sales and stock

| Endpoint | Method | Feature / action | Notes |
|---|---|---|---|
| `sales.php` | GET | sales / view | POS product list with `checkout` tax settings and enabled `payment_methods` |
| `sales.php?view=history` | GET | sales / view | `from`, `to` (YYYY-MM-DD), `q` (receipt or cashier), `status` |
| `sales.php?view=receipt&id=` | GET | sales / view | Business, sale, items, payments (selling prices only) |
| `sales.php` | POST | sales / create | `{ items:[{product_id, qty}], discount, customer_id?, payments:[{method, amount, reference?}] }`. Recalculates prices, checks stock under row locks, requires payments to equal the total, numbers the receipt from Settings (`OR-000001`), writes stock movements, warranties for products with warranty days, and a balanced journal entry. |
| `inventory.php` | GET | inventory / view | Products (cost only for owner/manager); `?view=low_stock`, `?view=categories`, `?view=movements&id=` |
| `inventory.php` | POST | inventory / create | Create a product (opening stock recorded as a movement) |
| `inventory.php` | POST `action=adjust_stock` | inventory / create | `{ id, quantity_change, note }`; never below zero |
| `inventory.php` | PUT | inventory / edit | Edit product details. **Does not change stock**; omitted fields keep their saved values. |

## Service

| Endpoint | Method | Feature / action | Notes |
|---|---|---|---|
| `repairs.php` | GET | repairs / view | Board with `status`, `q`, `technician_id`; technicians only see their own jobs |
| `repairs.php?view=parts&id=` | GET | repairs / view | Parts used on a job |
| `repairs.php?view=technicians` | GET | repairs / view | Active technicians (id, name) for the intake form |
| `repairs.php` | POST | repairs / create | Intake: device, problem, customer, technician, IMEI, promised date, condition, accessories |
| `repairs.php` | PUT | repairs / edit | Status changes follow the workflow; work needs an approved estimate; release posts the invoice and creates a workmanship warranty. Money fields lock once a job is closed. Actions: `add_part`, `return_part` |
| `repairs.php` | PUT `action=record_payment` | repairs / view, role owner/manager/cashier | `{ id, amount, method, reference? }` on a released job |
| `customers.php` | GET / POST / PUT | customers | List/search (`q`), profile with purchases, repairs and warranties (`?id=`), create, edit |
| `warranty.php?view=warranties&q=` | GET | warranties / view | Staff warranty search (returns the `id` a claim needs) |
| `warranty.php` | GET / POST / PUT | warranties | Claims list (`status`), file a claim, update status. Approve/deny: owner or manager only |

## Website administration

| Endpoint | Method | Feature / action | Notes |
|---|---|---|---|
| `inquiries.php` | GET / PUT | website | List by `status` (`new`, `replied`, `closed`); update status |
| `testimonials.php?view=all` | GET | website / view | All reviews including pending |
| `testimonials.php` | PUT | website / edit | `{ id, action: approve\|hide\|delete }` |

## Finance and administration

| Endpoint | Method | Access | Notes |
|---|---|---|---|
| `dashboard.php` | GET | dashboard / view | Today's sales, low stock, repair workload |
| `accounting.php` | GET / POST / PUT | accounting | Chart of accounts, journals, ledger, expenses. Journals must balance. Standard system accounts cannot be deactivated. |
| `reports.php?report=…` | GET | reports / view | Sales, payments, stock, repairs, profit, staff, and (owner/bookkeeper) income statement, balance sheet, aging, tax and cash movement |
| `audit.php` | GET | audit / view | Filters: `from`, `to`, `action`, `entity`, `q` |
| `users.php` | GET / POST / PUT | user_management; password reset owner only | Staff accounts. The business always keeps one active owner. |
| `permissions.php` | GET / POST | Owner | Role permission matrix and module switches |
| `settings.php` | GET / PUT | settings | Business profile and checkout tax |
| `ai/assistant.php`, `ai/settings.php`, `ai/knowledge.php` | — | Signed in / owner | Staff AI assistant; see [AI architecture](AI_ARCHITECTURE.md) |

### Public chatbot review boundary

`POST /api/ai/chatbot.php` accepts a `message` and retains its existing answer, sources, handoff, handoff URL and request ID response fields. It matches only exact published FAQ questions or product names whose current content has been reviewed; everything else returns a contact handoff. See [Supabase operations](SUPABASE_OPERATIONS.md) for approval and revocation.

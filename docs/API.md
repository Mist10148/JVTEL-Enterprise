# MSMease API reference

All endpoints live in `public/api/` and answer with the same JSON shape:

```json
{ "ok": true, "data": { }, "error": null }
```

On failure `ok` is `false`, `data` is `null` and `error` is a message that is safe to show to the user. Database errors are never sent to the browser; with `APP_DEBUG=false` they become `"Something went wrong on the server"`.

## Conventions

| Topic | Rule |
|---|---|
| Sign-in | PHP session cookie from `auth/login.php`. Sessions end after `SESSION_LIFETIME` seconds without activity. Staff pages also sign out on their own after the same time with no clicks, typing or scrolling, and any `401` on a staff page opens the sign-in page. The cookie is HTTPS-only when `APP_ENV=production`. |
| CSRF | Every signed-in `POST`/`PUT` must send the `X-CSRF-Token` header. `api.js` does this automatically after staff sign-in or workspace session validation. Missing or wrong token → `419`. |
| Permissions | Staff endpoints call `Auth::requireFeature(feature, action)`. The owner has every feature. Other roles use the defaults below. |
| Tenancy | Staff data is always scoped to the signed-in user's `business_id`. Public endpoints use `DEFAULT_BUSINESS_ID`. |
| Money | Amounts are strings with two decimals (`"1299.00"`). Send at most two decimals and at most ₱999,999,999.99; checkout and the product form share the same rule (`src/Money.php`) and work in whole centavos. |
| Status codes | `400` validation, `401` not signed in, `403` not allowed, `404` not found, `405` wrong method, `419` CSRF, `429` rate limited, `500` server error. |

## Default permissions by role

The source of truth is `Auth::defaultFeaturePermissions()` in [`src/Auth.php`](../src/Auth.php). `/api/auth/me.php` returns the resulting permissions for the signed-in user, and the admin menu hides links the user cannot open.

| Feature | Manager | Cashier | Technician | Bookkeeper |
|---|---|---|---|---|
| `dashboard` | view | — | — | view |
| `sales` (POS, receipts) | view, create | view, create | — | — |
| `inventory` | view, create, edit | view (no cost) | view (repair parts only, no cost) | — |
| `customers` | view, create, edit | view, create | view | — |
| `warranties` | view, create, edit (+ approve/deny claims) | view | view, create, edit (no approve/deny) | — |
| `user_management`, `settings` | owner only | | | |

## Authentication

| Endpoint | Method | Access | Notes |
|---|---|---|---|
| `auth/login.php` | POST | Public | `{ email, password }` → `{ user, csrf_token, permissions }` |
| `auth/logout.php` | POST | Signed in | Ends the session |
| `auth/me.php` | GET | Signed in | `{ user, csrf_token, permissions, session_lifetime }`. `session_lifetime` is the idle sign-out time in seconds. |

## Public website

| Endpoint | Method | Notes |
|---|---|---|
| `site.php` | GET | Store details for customers (name, tagline, address, phone, email, Messenger/Facebook, hours), published FAQs, service categories, and `repair_services: { note, items:[{name, description, starting_price}] }` from the `repair_services` setting |
| `products.php` | GET | Published products only. For search, filters and paging use `?view=catalog` (see [Public product catalog](#public-product-catalog)). Returns the existing `in_stock` boolean plus the public `availability` label code. Untracked items keep `in_stock: true` for legacy callers and use `availability: in_store`. The response excludes stock quantities and cost. `?view=filters` lists brands and categories. |
| `warranty.php?receipt_no=…` or `?imei=…` | GET | Warranty coverage, dates and status (`active`, `expired`, `not_started`). `ends_on` is the last covered day. Limited to 20 lookups per browser session every 10 minutes (`429` after that). |
| `testimonials.php` | GET | Approved reviews (`?limit=`) |
| `ai/chatbot.php` | POST | `{ message }` → `{ answer, sources, handoff, handoff_url }` from public shop facts. Rate limited per session. See [How the chatbot works](AI_ARCHITECTURE.md). |

## Sales and stock

| Endpoint | Method | Feature / action | Notes |
|---|---|---|---|
| `sales.php` | GET | sales / view | POS product list with stock tracking, serialization eligibility and warranty days, `checkout` tax settings and enabled `payment_methods`. JVTEL enables `cash` and `gcash`; `maya`, `card` and `bank` are off unless the `payment_methods` setting turns them on. |
| `sales.php?view=receipt&id=` | GET | sales / view | Business, sale, items, payments (selling prices only) |
| `sales.php` | POST | sales / create | `{ items:[{product_id, qty, serial_or_imeis?}], discount, customer_id?, payments:[{method, amount, reference?}] }`. Each line allows 1 to 9,999 units. Recalculates prices, checks stock under row locks (tracked products only), requires payments to equal the total, numbers the receipt from Settings (`OR-000001`), writes stock movements for tracked products, warranties for products with warranty days, and an audit record. The discount is shared across lines by value; rounding leftovers go to the most expensive line so no line total is negative. A warranty of N days ends on day N (a 7-day warranty bought on the 1st ends on the 7th). Warranty coverage text for a brand-new item adds the 1-year manufacturer warranty at the brand's service center. |
| `inventory.php` | GET | inventory / view | Products (cost only for owner/manager) with `track_stock` and `warranty_days`; `?view=low_stock` (tracked products only), `?view=categories`, `?view=movements&id=` |
| `inventory.php` | POST | inventory / create | Create a product. Prices must be zero or more with at most two decimals. Accepts `track_stock` (default true; turn off for non-gadgets) and `warranty_days` (0–3650, the period JVTEL handles). Opening stock is recorded as a movement for tracked products. |
| `inventory.php` | POST `action=adjust_stock` | inventory / create | `{ id, quantity_change, note }`; never below zero; rejected for untracked products |
| `inventory.php` | PUT | inventory / edit | Edit product details. **Does not change stock**; omitted fields keep their saved values. The audit record includes cost, category and barcode changes. |

The optional `serial_or_imeis` field is an array of strings for tracked or serialized products with a warranty. Send at most one identifier per unit and 100 per sale. Preserve leading zeros. Identifier comparisons within a sale ignore case. Units without an identifier can still be found by receipt. The public receipt result combines identical coverage entries.

`GET /api/inventory.php?view=workspace` returns `{ categories, products }` under the existing inventory view permission.

## Customers and warranty

| Endpoint | Method | Feature / action | Notes |
|---|---|---|---|
| `customers.php` | GET / POST / PUT | customers | List/search (`q`), profile with purchases and warranties (`?id=`), create, edit |
| `warranty.php?view=warranties&q=` | GET | warranties / view | Staff warranty search (returns the `id` a claim needs) |
| `warranty.php` | GET / POST / PUT | warranties | Claims list (`status`; each claim includes the repair's `technician_id`), file a claim, update status. Claims on an expired warranty are refused. Approve/deny: owner or manager only. Technicians can update only claims linked to a repair assigned to them. |

`GET /api/warranty.php?view=workspace` returns `{ warranties, claims }` under the existing warranty view permission.

## Administration

| Endpoint | Method | Access | Notes |
|---|---|---|---|
| `dashboard.php` | GET | dashboard / view | Sales for the shop's local day, `low_stock_count`, `out_of_stock_count`, and up to 12 rows in `low_stock` |
| `users.php` | GET | Owner | Read-only staff directory: name, email, role, active status, and timestamps. Account changes are deferred. |
| `settings.php` | GET / PUT | Owner | Business profile and checkout tax. Audit records keep the old and new values. Profile updates can include `messenger_url` and `facebook_url` as HTTPS links to the respective platforms. An empty value clears a link, and an omitted field preserves its stored value. |
| `ai/assistant.php` | POST | Signed in (CSRF) | `{ message }` → `{ answer, sources, handoff }` from staff facts for the user's role. Stock counts also need `inventory` view and today's sales need `dashboard` view, so turning a module off hides that data from the assistant too. See [How the chatbot works](AI_ARCHITECTURE.md). |


### Public product catalog

`GET /api/products.php?view=catalog` returns `{ items, total, page, page_size }` inside the normal response envelope. The page size is nine. Optional query parameters are `q`, repeated `brand[]`, `category[]` (category IDs), `condition[]` (`New` or `Pre-owned`), `min_price`, `max_price`, `page`, `sort` (`newest`, `name`, `price_asc`, or `price_desc`), and `availability` (`in_stock`, `out_of_stock`, or `in_store`). The legacy `in_stock=1` query still selects in-stock and untracked products. Only published products are returned. Each item has the same availability fields as the default response.

`GET /api/products.php?view=featured` accepts one to 12 repeated `names[]` values. The response is the usual published product array, filtered by exact case-insensitive names. Home uses the returned variants to decide when it can display live prices and availability.

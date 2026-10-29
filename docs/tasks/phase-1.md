# Phase 1 — MVP

**Goal:** everything the final project needs: all public pages, live product catalog with search & filters, staff login, inventory, POS with split payments and receipts, dashboard, light/dark mode and the public FAQ chatbot.

**Finish line:** every box in [PRD §13 — Final project acceptance](../PRD.md#13-success-metrics-and-acceptance-criteria) is checked.

Before starting, read the [team README](README.md) and the [Coding Guide](CODING_GUIDE.md).

## Overview

| Person | Tasks |
|--------|-------|
| [FS-AI](#fs-ai--fullstack--ai) | Gemini client · Public chatbot API · Chat widget · Integration & final testing |
| [BE-1](#be-1--backend) | Settings API · Products API · Inventory API · Dashboard API |
| [BE-2](#be-2--backend) | FAQs & Inquiries API · Testimonials API · Sales API (POS) · Receipts & sales list |
| [FE-1](#fe-1--frontend) | Public layout · Home · About · Services · Contact · FAQ page · Admin website page |
| [FE-2](#fe-2--frontend) | Products page · Testimonials page · Warranty page · Admin inventory · Admin settings |
| [FE-3](#fe-3--frontend) | Admin layout · Login · POS · Receipt · Dashboard |

### Week 1 priorities (these unblock everyone else)

1. **FE-1** — public layout (`P1-FE1-01`) so other public pages can use the header and footer.
2. **FE-3** — admin layout + login (`P1-FE3-01`, `P1-FE3-02`) so other admin pages can use them.
3. **BE-1** — products API (`P1-BE1-02`) so the Products, Home, POS and Inventory pages get real data.
4. **BE-2** — sales API (`P1-BE2-03`) because the POS needs it and it is the hardest backend task.

---

## FS-AI — Fullstack + AI

### P1-AI-01 · Gemini client

**PRD:** §7 · **Files:** `src/Gemini.php`, `src/bootstrap.php` (add one `require_once`) · **Depends on:** —

The Gemini API key must **only** be used in PHP, never in JavaScript.

**Steps**
- [ ] Get a free API key at <https://aistudio.google.com/app/apikey> and put it in your own `.env` as `GEMINI_API_KEY`. Share the key with the team privately (not in git).
- [ ] Create a `Gemini` class with one main method:
  ```php
  Gemini::generate($systemInstruction, $history, $userMessage)
  // $history = [['role' => 'user', 'text' => '...'], ['role' => 'model', 'text' => '...']]
  // returns the reply text (string)
  ```
- [ ] Use cURL to `POST https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent` with the header `x-goog-api-key: {GEMINI_API_KEY}`.
- [ ] Build the body with `system_instruction`, `contents` (history + new message) and `generationConfig` (`temperature`, `maxOutputTokens` from `.env`).
- [ ] Read the reply from `candidates[0].content.parts[0].text`.
- [ ] Set a timeout (e.g. 20 seconds). If cURL fails or the response has no text, `throw new Exception('AI is not available right now')`.
- [ ] Add `require_once __DIR__ . '/Gemini.php';` to `src/bootstrap.php`.

**Done when:** a small test file calling `Gemini::generate('You are helpful.', [], 'Say hi')` prints a reply. Delete the test file before committing.

---

### P1-AI-02 · Public chatbot API

**PRD:** AI-02, AI-03, AI-04, AI-05 · **Files:** `public/api/ai/chatbot.php` · **Depends on:** P1-AI-01

**Request / response**
```json
// POST api/ai/chatbot.php
{ "message": "May iPhone 15 pa kayo?" }

// Response data
{ "reply": "Yes! The iPhone 15 128GB Black is in stock for ₱49,990..." }
```

**Steps**
- [ ] Allow `POST` only. Reject an empty message or a message longer than 500 characters.
- [ ] Check `settings` key `ai` → if `chatbot_enabled` is false, return an error "Chatbot is turned off".
- [ ] **Rate limit:** keep a list of timestamps in `$_SESSION['chatbot_times']`. Remove ones older than 10 minutes. If 20 or more remain, return error 429 "Too many messages, please wait a few minutes".
- [ ] **Build the context** (only public, safe data):
  - Business name, address, hours, phone, Messenger link (from `businesses`).
  - Published FAQs (`question`, `answer`).
  - Published products: `name`, `brand`, `variant`, `selling_price`, and **only** "in stock" / "out of stock" — never the number, never `cost_price`.
  - Warranty policy text (ask FE-2 for the text on the Warranty page, or store it in `settings` key `warranty_policy`).
- [ ] Write the **system instruction**. It should say:
  - You are the friendly assistant of JVTEL Enterprise. You may reply in English or Taglish.
  - Only answer using the information given below. Do not make up prices or products.
  - Never talk about cost prices, exact stock counts, staff or other customers.
  - If you don't know, say so and give the Messenger link and the Contact page link.
  - Keep answers short (max ~4 sentences).
- [ ] Keep the last 10 messages in `$_SESSION['chatbot_history']` and send them as history.
- [ ] Catch exceptions from Gemini and return a friendly error with the Messenger link.

**Done when:**
- "What are your store hours?" gets the correct hours.
- "How much is the cost price of the iPhone?" is politely refused.
- "Do you sell cars?" says they don't know and gives the Messenger / Contact link.
- The 21st message within 10 minutes is blocked.

---

### P1-AI-03 · Chat widget (all public pages)

**PRD:** AI-01, PW-08 · **Files:** `public/assets/js/chatbot.js`, `public/assets/css/chatbot.css` · **Depends on:** P1-AI-02, P1-FE1-01

**Steps**
- [ ] A round floating button at the bottom-right ("Chat with us"). Clicking it opens a chat panel; clicking again (or a close button) hides it.
- [ ] The panel has a message list, a text input with a label, and a Send button. Enter key also sends.
- [ ] Show the visitor's message right away, then a "Typing…" message while waiting for `apiPost('ai/chatbot.php', { message })`.
- [ ] Show replies with `textContent` (never `innerHTML`).
- [ ] Show errors inside the chat as a bot message (e.g. "Sorry, I can't answer right now. Message us on Messenger.").
- [ ] Disable the Send button while waiting so the visitor can't double-send.
- [ ] First message when opened: a short greeting + 2–3 example questions as buttons.
- [ ] Use only the color variables from `base.css` so dark mode works.
- [ ] On a 360px screen the open panel fills most of the screen.
- [ ] Ask FE-1 to add these two lines to every public page (or to `nav.js`):
  ```html
  <link rel="stylesheet" href="assets/css/chatbot.css">
  <script type="module" src="assets/js/chatbot.js"></script>
  ```
- [ ] Any element with `data-open-chat` should open the chat (FE-1 uses this on the FAQ page).

**Done when:** the chat works on every public page, in light and dark mode, on a phone and with the keyboard only.

---

### P1-AI-04 · Integration and final testing

**PRD:** §13 · **Files:** — (fixes go to the owner's files through PRs) · **Depends on:** most Phase 1 tasks

**Steps**
- [ ] Review PRs where frontend meets backend (check the JSON field names match on both sides).
- [ ] Mid-phase: run through the whole app once and list problems as GitHub issues assigned to the owner.
- [ ] End of phase: go through every box in [PRD §13](../PRD.md#13-success-metrics-and-acceptance-criteria) and tick it only when it works.
- [ ] Test the full flow: owner logs in → adds a product and publishes it → product appears on the public Products page → cashier sells it with cash + GCash → stock goes down on the public page → dashboard shows the sale.
- [ ] Test on at least one real phone.
- [ ] Check there are no secrets in the repo (`git grep -i "api_key\|password"`).

**Done when:** every PRD §13 box is checked.

---

## BE-1 — Backend

### P1-BE1-01 · Settings API

**PRD:** ST-01, ST-03 · **Files:** `public/api/settings.php` · **Depends on:** —

**Endpoints**

| Method | Who | What |
|--------|-----|------|
| `GET settings.php` | Public | Business profile + enabled payment methods |
| `PUT settings.php` | Owner | Update business profile and payment methods |

**GET response data**
```json
{
  "business": { "name": "JVTEL Enterprise", "tagline": "...", "address": "...", "phone": "...",
                "email": "...", "messenger_url": "...", "facebook_url": "...", "hours": "...",
                "logo_url": null, "primary_color": "#1e66f5", "accent_color": "#22c55e" },
  "payment_methods": { "cash": true, "gcash": true, "maya": true, "card": true, "bank": true }
}
```

**Steps**
- [ ] `GET`: select the business row by `businessId()` (only the columns above) and the `payment_methods` row from `settings`. Decode the JSON value with `json_decode($row['value'], true)`.
- [ ] `PUT`: `Auth::requireRole(['owner'])` and `Auth::checkCsrf()`.
- [ ] Only update the fields that were sent. Keep a list of allowed field names and ignore anything else.
- [ ] `name` cannot be empty. Colors must look like `#1e66f5` (use `preg_match('/^#[0-9a-fA-F]{6}$/', $color)`).
- [ ] Payment methods: save the whole object back to `settings` with `UPDATE settings SET value = ? ... WHERE key = 'payment_methods'` (pass `json_encode($methods)`).
- [ ] Return the updated settings in the same shape as GET.

**Done when:** GET works without login; PUT works for the owner and returns 403 for a cashier.

---

### P1-BE1-02 · Products API

**PRD:** PW-03, PW-09, IN-03, IN-04 · **Files:** `public/api/products.php` · **Depends on:** —

**Endpoints**

| Method | Who | What |
|--------|-----|------|
| `GET products.php` | Public | List **published** products, with search and filters |
| `GET products.php?id=5` | Public | One published product |
| `GET products.php?filters=1` | Public | Lists of brands and categories for the filter dropdowns |
| `GET products.php?all=1` | Staff (signed in) | All products including unpublished, with `cost_price` (cashiers don't get `cost_price`) |
| `POST products.php` | Owner, Manager | Create a product |
| `PUT products.php?id=5` | Owner, Manager | Update a product |
| `DELETE products.php?id=5` | Owner, Manager | Delete a product (only if it was never sold) |

**Query parameters for the list**

| Param | Example | Meaning |
|-------|---------|---------|
| `search` | `iphone` | Name, brand or SKU contains this (use `ILIKE`) |
| `category_id` | `1` | Only this category |
| `brand` | `Apple` | Only this brand |
| `min_price`, `max_price` | `5000`, `30000` | Selling price range |
| `in_stock` | `1` | Only `stock_qty > 0` |
| `sort` | `price_asc`, `price_desc`, `name`, `newest` | Order |
| `limit` | `4` | Max rows (Home page uses this for featured products) |

**Public product shape** (never include `cost_price` here)
```json
{ "id": 1, "name": "iPhone 15", "brand": "Apple", "category_id": 1, "category_name": "Smartphones",
  "variant": { "storage": "128GB", "color": "Black", "condition": "New" },
  "description": null, "selling_price": "49990.00", "in_stock": true, "image_url": null, "warranty_days": 365 }
```

**Steps**
- [ ] Build the `WHERE` part step by step: start with `$where = ['p.business_id = ?']` and `$params = [$businessId]`, then add a condition + param for each filter that was sent. Join with `implode(' AND ', $where)`.
- [ ] For `sort`, use a fixed list (`$sorts = ['price_asc' => 'p.selling_price ASC', ...]`). **Never** put the user's text directly into `ORDER BY`.
- [ ] Public list only shows `is_published = true` and only category type `product` (not parts).
- [ ] Decode `variant` JSON for each row before returning.
- [ ] `?all=1` requires login; add `cost_price`, `stock_qty`, `reorder_point`, `is_published`, `sku`, `barcode` — but remove `cost_price` if the role is `cashier`.
- [ ] `POST`/`PUT`: validate `name` (required), `selling_price` and `cost_price` (numbers ≥ 0), `reorder_point` (int ≥ 0). `stock_qty` is **not** editable here — stock only changes through the inventory API.
- [ ] `DELETE`: if the product has rows in `sale_items`, return an error "This product has sales. Unpublish it instead."
- [ ] Return 404 when a product id doesn't exist (or isn't published for public requests).

**Done when:** all example queries in the table above return the right products (test with the seed data), and a cashier can't create products.

---

### P1-BE1-03 · Inventory API

**PRD:** IN-01, IN-02 · **Files:** `public/api/inventory.php` · **Depends on:** P1-BE1-02

**Endpoints**

| Method | Who | What |
|--------|-----|------|
| `GET inventory.php` | Owner, Manager, Cashier (view), Technician (parts only) | Stock list: id, sku, name, category, stock_qty, reorder_point, `is_low` |
| `GET inventory.php?low_stock=1` | same | Only items where `stock_qty <= reorder_point` |
| `GET inventory.php?movements=1&product_id=5` | Owner, Manager | Stock history of one product |
| `POST inventory.php` | Owner, Manager | Stock adjustment |

**Adjustment request**
```json
{ "product_id": 5, "qty_change": 10, "note": "New delivery from supplier" }
```

**Steps**
- [ ] Technicians only see products whose category type is `part`.
- [ ] `is_low` = `stock_qty <= reorder_point`. Sort low-stock items first.
- [ ] Adjustment: `qty_change` can be positive or negative but not 0. `note` is required.
- [ ] Do the adjustment inside a **transaction**:
  1. `SELECT stock_qty FROM products WHERE id = ? AND business_id = ? FOR UPDATE`
  2. If the new quantity would go below 0, roll back and return an error.
  3. `UPDATE products SET stock_qty = stock_qty + ?`
  4. `INSERT INTO stock_movements (..., reason = 'adjustment', user_id = current user)`
- [ ] Return the new `stock_qty`.

**Done when:** an adjustment changes the stock, adds a movement row, and the change appears on the public Products page (in stock / out of stock).

---

### P1-BE1-04 · Dashboard API

**PRD:** DB-01, DB-02, DB-03, SL-06 · **Files:** `public/api/dashboard.php` · **Depends on:** P1-BE2-03 (needs sales to exist; test with a few manual sales)

**Who:** Owner, Manager, Bookkeeper.

**`GET dashboard.php?range=today|week|month` response data**
```json
{
  "sales_total": "75480.00",
  "transactions": 6,
  "best_sellers": [ { "product_id": 1, "name": "iPhone 15", "qty_sold": 2, "revenue": "99980.00" } ],
  "slow_movers":  [ { "product_id": 8, "name": "iPhone 12 Battery", "qty_sold": 0 } ],
  "low_stock":    [ { "product_id": 4, "name": "iPad 10th Gen", "stock_qty": 1, "reorder_point": 1 } ],
  "daily_sales":  [ { "day": "2026-10-24", "total": "12000.00" } ]
}
```

**Steps**
- [ ] Work out the start date from `range`: today → `date('Y-m-d')`, week → 6 days ago, month → 29 days ago. Default is `today`.
- [ ] Only count sales with `status = 'completed'`.
- [ ] `best_sellers`: top 5 by quantity (`SUM(qty)` from `sale_items` joined to `sales`, `GROUP BY` product).
- [ ] `slow_movers`: 5 products with the least sold in the last 30 days (use `LEFT JOIN` so products with 0 sales appear).
- [ ] `low_stock`: same rule as the inventory API.
- [ ] `daily_sales`: one row per day in the range (`date(created_at)`, `SUM(total)`). This powers the sales report / chart.
- [ ] Write each part as its own small function (`getSalesTotal()`, `getBestSellers()`...).

**Done when:** after making 3 test sales in the POS, the numbers match what you count by hand.

---

## BE-2 — Backend

### P1-BE2-01 · FAQs and Inquiries API

**PRD:** PW-05, PW-08 · **Files:** `public/api/faqs.php` (new), `public/api/inquiries.php` · **Depends on:** —

**Endpoints**

| Method | Who | What |
|--------|-----|------|
| `GET faqs.php` | Public | Published FAQs ordered by `sort_order` |
| `POST inquiries.php` | Public | Contact form submission |
| `GET inquiries.php` | Owner, Manager | List inquiries, newest first, optional `?status=new` |
| `PUT inquiries.php?id=3` | Owner, Manager | Change status to `new`, `replied` or `closed` |

**Contact form request**
```json
{ "name": "Juan", "email": "juan@email.com", "phone": "09171234567", "message": "Do you fix MacBooks?" }
```

**Steps**
- [ ] The FAQs endpoint is already written as the example in the [Coding Guide](CODING_GUIDE.md#the-standard-endpoint-layout) — start from it.
- [ ] Inquiry: `name` and `message` required. At least one of `email` or `phone` required. Check email with `filter_var($email, FILTER_VALIDATE_EMAIL)`. Limit message to 1000 characters.
- [ ] Simple spam protection: allow max 3 inquiries per session per 10 minutes (same idea as the chatbot rate limit).
- [ ] `PUT`: status must be one of the 3 allowed values.

**Done when:** the Contact form saves a row in `inquiries` and the owner can list and update it.

---

### P1-BE2-02 · Testimonials API

**PRD:** PW-06 · **Files:** `public/api/testimonials.php` · **Depends on:** —

**Endpoints**

| Method | Who | What |
|--------|-----|------|
| `GET testimonials.php` | Public | Approved testimonials, newest first |
| `GET testimonials.php?all=1` | Owner, Manager | All, including not approved |
| `POST testimonials.php` | Public | Submit a review (saved with `is_approved = false`) |
| `POST testimonials.php` (signed in) | Owner, Manager | Add a review with a `photo_url` (e.g. from JVTEL's Facebook) — saved approved |
| `PUT testimonials.php?id=2` | Owner, Manager | Approve / unapprove (`{ "is_approved": true }`) |
| `DELETE testimonials.php?id=2` | Owner, Manager | Delete |

**Steps**
- [ ] Public submit: `customer_name` and `message` required, `rating` must be 1–5. Ignore any `is_approved` or `photo_url` sent by the public.
- [ ] Staff add: same checks, plus optional `photo_url`. For Phase 1, photos are saved in `public/assets/img/testimonials/` and the URL is like `assets/img/testimonials/juan.jpg`. (Real uploads come in Phase 2.)
- [ ] Public GET never returns unapproved reviews.

**Done when:** a public review only shows on the website after the owner approves it.

---

### P1-BE2-03 · Sales API (POS checkout)

**PRD:** SL-01, SL-02, SL-03, IN-01 · **Files:** `public/api/sales.php` · **Depends on:** P1-BE1-02

This is the most important backend task. Take your time and test it well.

**Who:** Owner, Manager, Cashier.

**Request**
```json
{
  "customer_name": "Walk-in",
  "items": [
    { "product_id": 1, "qty": 1, "discount": 0 },
    { "product_id": 6, "qty": 2, "discount": 50 }
  ],
  "discount": 0,
  "payments": [
    { "method": "cash",  "amount": 30000 },
    { "method": "gcash", "amount": 20240, "reference": "1234567890123" }
  ]
}
```

**Response data**
```json
{ "sale_id": 12, "receipt_no": "OR-000012", "total": "50240.00", "change": "0.00" }
```

**Steps**
- [ ] `Auth::requireRole(['owner', 'manager', 'cashier'])` and `Auth::checkCsrf()`.
- [ ] Validate: at least 1 item; every `qty` is a whole number ≥ 1; discounts ≥ 0; at least 1 payment; every payment method is in the allowed list **and** enabled in `settings.payment_methods`; amounts > 0.
- [ ] **Never trust prices from the browser.** Look up each product's `selling_price` and `cost_price` from the database.
- [ ] Do everything below in **one transaction** (`beginTransaction` / `commit`, `rollBack` on any error):
  1. For each item: `SELECT ... FROM products WHERE id = ? AND business_id = ? FOR UPDATE`. If not found or `stock_qty < qty`, roll back and return "Not enough stock for {name}".
  2. Calculate each `line_total = selling_price * qty - discount`, then `subtotal`, then `total = subtotal - sale discount`. Total can't be below 0.
  3. Sum the payments. If the sum is less than `total`, return "Payment is not enough". Only **cash** can be more than needed — `change = paid - total`; if non-cash payments alone are more than the total, return an error.
  4. Get the next receipt number: `SELECT value FROM settings WHERE key = 'receipt' ... FOR UPDATE`, build `prefix + str_pad(next_number, 6, '0', STR_PAD_LEFT)`, then save `next_number + 1`.
  5. `INSERT INTO sales` (with `cashier_id` = current user, `customer_id` null for walk-in) `RETURNING id`.
  6. `INSERT INTO sale_items` for each item (save `unit_cost` too — it is used for profit later).
  7. `INSERT INTO payments` for each payment. Save the cash payment as `amount - change` so payments add up to the total.
  8. `UPDATE products SET stock_qty = stock_qty - ?` and `INSERT INTO stock_movements` with `reason = 'sale'`, `qty_change = -qty`, `reference_id = sale id`.
- [ ] Round money with `round($value, 2)`.

**Done when:**
- A sale with cash + GCash saves correctly in all 5 tables and stock goes down.
- Selling more than the stock fails and **nothing** is saved (check that no `sales` row was created).
- Two sales in a row get receipt numbers `OR-000001` and `OR-000002`.

---

### P1-BE2-04 · Receipt and sales list

**PRD:** SL-03, SL-06 · **Files:** `public/api/sales.php` · **Depends on:** P1-BE2-03

**Endpoints**

| Method | Who | What |
|--------|-----|------|
| `GET sales.php?id=12` | Owner, Manager, Cashier | Full receipt data |
| `GET sales.php?from=2026-10-01&to=2026-10-31` | Owner, Manager, Cashier | List of sales (receipt_no, date, cashier name, total, status) |

**Receipt response data**
```json
{
  "business": { "name": "...", "address": "...", "phone": "..." },
  "sale": { "id": 12, "receipt_no": "OR-000012", "created_at": "...", "cashier_name": "...",
            "subtotal": "...", "discount": "...", "total": "...", "status": "completed" },
  "items": [ { "name": "iPhone 15", "qty": 1, "unit_price": "49990.00", "discount": "0.00", "line_total": "49990.00" } ],
  "payments": [ { "method": "cash", "amount": "30000.00", "reference": null } ]
}
```

**Steps**
- [ ] Never return `unit_cost` in these responses.
- [ ] Sales list: default to today if no dates are sent. Max 200 rows.
- [ ] Cashiers only see their own sales in the list.

**Done when:** FE-3's receipt page can print a complete receipt from this data.

---

## FE-1 — Frontend

### P1-FE1-01 · Public layout (header, nav, footer)

**PRD:** PW-10, §8 Responsive · **Files:** `public/assets/js/nav.js`, `public/assets/css/public.css`, all public `.html` files · **Depends on:** —

Do this first — every public page uses it.

**Steps**
- [ ] Every public page has this body skeleton:
  ```html
  <body>
    <div id="site-header"></div>
    <main id="main" class="container">
      <!-- page content -->
    </main>
    <div id="site-footer"></div>
    <script type="module" src="assets/js/nav.js"></script>
  </body>
  ```
- [ ] `nav.js` fills `#site-header` and `#site-footer` so we only write them once. (Fixed HTML with no user data, so `innerHTML` is OK here.)
- [ ] Header: logo/shop name (link to Home), links to Home, Products, Services, About, Testimonials, Warranty, FAQ, Contact, Track Repair, and a theme button with `data-theme-toggle`.
- [ ] Highlight the current page's link (compare `link.href` with `location.href`, add `class="active"` and `aria-current="page"`).
- [ ] On phones: a hamburger `<button aria-expanded="false">` that opens/closes the menu.
- [ ] Footer: address, hours, phone numbers, email, Messenger / Facebook links (load from `apiGet('settings.php')`; show fixed text if it fails), copyright year.
- [ ] Add a "Skip to content" link at the very top for keyboard users.
- [ ] Load the chatbot here too (coordinate with FS-AI, see P1-AI-03).
- [ ] Create an empty skeleton (head + header + footer) in **every** public HTML file so FE-2 and FS-AI can start.

**Done when:** all public pages show the same header and footer, the menu works on a 360px screen, and dark mode works.

---

### P1-FE1-02 · Home page

**PRD:** PW-01 · **Files:** `public/index.html`, `public/assets/js/pages/home.js` · **Depends on:** P1-FE1-01, P1-BE1-02, P1-FE2-01 (product card)

**Steps**
- [ ] **Hero:** shop name, tagline, a big photo, two buttons: "Browse Products" and "Book a Repair" (to Contact).
- [ ] **Featured products:** `apiGet('products.php?limit=4&in_stock=1&sort=newest')`, shown with FE-2's `createProductCard()` (from `assets/js/pages/product-card.js`).
- [ ] **Services overview:** 3 cards (Phone, Laptop, Tablet repair) linking to the Services page.
- [ ] **Why choose us:** warranty, fast repair, Marymart Mall location (short points).
- [ ] **Store hours & location:** from `settings.php`.
- [ ] Call to action at the bottom: "Message us on Messenger".

**Done when:** the page looks good on phone and desktop in both themes, and featured products come from the database.

---

### P1-FE1-03 · About page

**PRD:** PW-02 · **Files:** `public/about.html` · **Depends on:** P1-FE1-01

**Steps**
- [ ] Shop story (use the details in the [business verification report](../reference/WEB%20DEV%20FINAL%20PROJECT.pdf) and PRD §12).
- [ ] Team section (photo cards: name + role). Use placeholders until JVTEL sends photos.
- [ ] Location: embedded Google Map `<iframe>` of Marymart Mall, Iloilo City (`loading="lazy"`, a `title` attribute) and the full address.
- [ ] Hours and contact numbers.

**Done when:** the map works and the page is readable on a phone.

---

### P1-FE1-04 · Services page (with search & filter)

**PRD:** PW-04, PW-09 · **Files:** `public/services.html`, `public/assets/js/pages/services.js` · **Depends on:** P1-FE1-01

**Steps**
- [ ] Until we have a services table (Phase 2), keep the list as an array at the top of `services.js`:
  ```js
  const SERVICES = [
    { name: 'Screen replacement', device: 'Phone', turnaround: '1–2 hours', startingPrice: 1500 },
    { name: 'Battery replacement', device: 'Phone', turnaround: '1 hour', startingPrice: 800 },
    // ... ask JVTEL for the real list
  ];
  ```
- [ ] Show each service as a card: name, device type, turnaround, "Starts at ₱…".
- [ ] Search box (filters by name as you type) and device filter buttons (All / Phone / Laptop / Tablet).
- [ ] Show "No services match your search." when nothing matches.
- [ ] Each card has an "Inquire" button that goes to `contact.html?service=Screen%20replacement` (Contact page pre-fills the message).

**Done when:** search and filter both work together, on phone and desktop.

---

### P1-FE1-05 · Contact page

**PRD:** PW-05 · **Files:** `public/contact.html`, `public/assets/js/pages/contact.js` · **Depends on:** P1-FE1-01, P1-BE2-01

**Steps**
- [ ] Contact info from `settings.php`: phone numbers (as `tel:` links), email (`mailto:`), Messenger button, hours.
- [ ] Contact form: name, email, phone, message — each with a `<label>`. Use `required` and `type="email"` for basic browser checks.
- [ ] If the URL has `?service=...`, pre-fill the message ("Hi, I'd like to ask about Screen replacement.").
- [ ] On submit: `event.preventDefault()`, disable the button, `apiPost('inquiries.php', data)`.
- [ ] Success: clear the form and show "Thanks! We'll get back to you soon." Error: show the message from the API.

**Done when:** a submitted form appears in the `inquiries` table and errors are shown clearly.

---

### P1-FE1-06 · FAQ page

**PRD:** PW-08 · **Files:** `public/faq.html`, `public/assets/js/pages/faq.js` · **Depends on:** P1-FE1-01, P1-BE2-01

**Steps**
- [ ] Load `apiGet('faqs.php')` and show each FAQ as `<details><summary>question</summary><p>answer</p></details>` (built with `textContent`).
- [ ] Search box that hides FAQs whose question and answer don't contain the search text.
- [ ] "Still have a question?" box with a button `data-open-chat` ("Ask our AI assistant") and a link to the Contact page.

**Done when:** search works and the button opens the chatbot.

---

### P1-FE1-07 · Admin "Website" page (inquiries + testimonials)

**PRD:** PW-05, PW-06 · **Files:** `public/admin/website.html` (new), `public/assets/js/admin/website.js` · **Depends on:** P1-FE3-01, P1-BE2-01, P1-BE2-02

**Steps**
- [ ] Uses the admin layout from FE-3. Owner and Manager only.
- [ ] **Inquiries** tab: table (date, name, contact, message, status). A status dropdown on each row saves with `apiPut('inquiries.php?id=' + id, { status })`. Filter by status.
- [ ] **Testimonials** tab: list all reviews with Approve / Unapprove / Delete buttons. A small form to add a review with a photo URL.
- [ ] Ask before deleting (`confirm('Delete this review?')`).

**Done when:** approving a review makes it appear on the public Testimonials page.

---

## FE-2 — Frontend

### P1-FE2-01 · Products page (search & filters)

**PRD:** PW-03, PW-09 · **Files:** `public/products.html`, `public/assets/js/pages/products.js`, `public/assets/js/pages/product-card.js` · **Depends on:** P1-FE1-01, P1-BE1-02 (use fake data until it is ready)

**Steps**
- [ ] `product-card.js` exports `createProductCard(product)` that returns an `<article>` with image (or a placeholder), name, variant text (e.g. "128GB · Black"), price in pesos, and an "In stock" / "Out of stock" badge. FE-1 reuses it on the Home page.
- [ ] Filter bar: search input, category dropdown, brand dropdown, min/max price, "In stock only" checkbox, sort dropdown. Fill the dropdowns from `apiGet('products.php?filters=1')`.
- [ ] When any filter changes, build the query string with `URLSearchParams` and call `apiGet('products.php?' + params)`.
- [ ] Wait 300ms after the user stops typing before searching (a simple debounce with `setTimeout` / `clearTimeout`).
- [ ] Put the filters in the page URL (`history.replaceState`) so a filtered page can be shared or refreshed.
- [ ] Show "Loading…", an error message, and "No products match your filters." states.
- [ ] Clicking a product opens a details view (a `<dialog>` is easiest) with description, all variant info, warranty days and a "Message us to order" Messenger button.
- [ ] Grid: 1 column on phones, 2 on tablets, 3–4 on desktop.

**Done when:** every filter works alone and together, and a product sold in the POS changes to "Out of stock" after refresh when its stock reaches 0.

---

### P1-FE2-02 · Testimonials page

**PRD:** PW-06 · **Files:** `public/testimonials.html`, `public/assets/js/pages/testimonials.js` · **Depends on:** P1-FE1-01, P1-BE2-02

**Steps**
- [ ] Load `apiGet('testimonials.php')`. Each card: photo (if any), name, stars, message, date.
- [ ] Stars: show "★★★★☆" text plus a hidden label for screen readers ("4 out of 5 stars").
- [ ] "Write a review" form: name, rating (1–5 radio buttons or select), message. On success: "Thank you! Your review will appear after we check it."

**Done when:** approved reviews display and the form submits.

---

### P1-FE2-03 · Warranty & Guarantee page

**PRD:** PW-07 · **Files:** `public/warranty.html` · **Depends on:** P1-FE1-01

**Steps**
- [ ] Coverage table: product type / repair type, warranty length, what is covered, what is **not** covered (e.g. water damage, physical damage).
- [ ] Conditions: keep the receipt, warranty seal not broken, etc. (use placeholders and mark them `TODO: confirm with JVTEL`).
- [ ] "How to claim" steps.
- [ ] A section for the **warranty checker** with a disabled form and the text "Coming soon" — it is built in Phase 2.
- [ ] Give the final policy text to FS-AI for the chatbot.

**Done when:** the page is clear and readable on a phone.

---

### P1-FE2-04 · Admin Inventory page

**PRD:** IN-01, IN-02, IN-03, IN-04 · **Files:** `public/admin/inventory.html`, `public/assets/js/admin/inventory.js` · **Depends on:** P1-FE3-01, P1-BE1-02, P1-BE1-03

**Steps**
- [ ] Table: SKU, name, variant, category, price, stock, reorder point, published (yes/no). Low-stock rows highlighted (use `--color-warning`).
- [ ] Search box and a "Low stock only" checkbox.
- [ ] "Add product" button opens a form in a `<dialog>`: name, brand, category, SKU, barcode, variant (storage, color, condition), cost price, selling price, reorder point, warranty days, image URL, description, "Show on website" checkbox.
- [ ] Each row has Edit (same form, filled in) and Adjust stock buttons.
- [ ] Adjust stock form: + or − quantity and a required note → `apiPost('inventory.php', ...)`.
- [ ] Hide Add / Edit / Adjust buttons for roles that can't use them (the API also blocks them).
- [ ] Hide the cost column for cashiers.

**Done when:** owner can add a product, publish it, adjust stock, and see it on the public Products page.

---

### P1-FE2-05 · Admin Settings page

**PRD:** ST-01, ST-02, ST-03 · **Files:** `public/admin/settings.html`, `public/assets/js/admin/settings.js` · **Depends on:** P1-FE3-01, P1-BE1-01

**Steps**
- [ ] Owner only — other roles see "Only the owner can change settings."
- [ ] **Business profile** form: name, tagline, address, phone, email, Messenger URL, Facebook URL, hours, logo URL, primary and accent color (`<input type="color">`).
- [ ] **Payment methods**: a checkbox for each of cash, GCash, Maya, card, bank.
- [ ] **Appearance**: a light/dark toggle (`data-theme-toggle`) with a short note that it is saved on this device.
- [ ] One Save button → `apiPut('settings.php', data)` → "Settings saved" message.

**Done when:** changing the phone number shows the new number in the public footer.

---

## FE-3 — Frontend

### P1-FE3-01 · Admin layout

**PRD:** US-02, DB-04 · **Files:** `public/assets/css/admin.css`, `public/assets/js/admin/layout.js` · **Depends on:** —

Do this first — every admin page uses it.

**Steps**
- [ ] Every admin page (except login) has:
  ```html
  <body class="admin">
    <div id="admin-sidebar"></div>
    <div class="admin-main">
      <div id="admin-topbar"></div>
      <main id="main"> <!-- page content --> </main>
    </div>
    <script type="module" src="../assets/js/admin/inventory.js"></script>
  </body>
  ```
- [ ] `layout.js` exports `async function setupAdminPage(allowedRoles)`:
  1. `const user = await requireUser()` (from `api.js`) — sends signed-out users to login.
  2. If `allowedRoles` doesn't include `user.role`, show "You don't have access to this page" and stop.
  3. Fill the sidebar with links **for this role only** (e.g. a cashier sees POS and Inventory, not Settings).
  4. Fill the topbar with the page title, user name + role, theme toggle and a Logout button (`apiPost('auth/logout.php')` then go to login).
  5. Return `user` so the page script can use it.
- [ ] Each page script starts with: `const user = await setupAdminPage(['owner', 'manager']);`
- [ ] On phones the sidebar is hidden behind a menu button.
- [ ] Create the empty skeleton for every admin page so FE-1 and FE-2 can start.

| Page | Roles |
|------|-------|
| Dashboard | owner, manager, bookkeeper |
| POS | owner, manager, cashier |
| Inventory | owner, manager, cashier, technician |
| Website | owner, manager |
| Settings | owner |

**Done when:** each role sees the right menu, and opening a page you can't access shows the message.

---

### P1-FE3-02 · Login page

**PRD:** US-01, US-06 · **Files:** `public/admin/login.html`, `public/assets/js/admin/login.js` · **Depends on:** — (the login API already exists)

**Steps**
- [ ] Centered card with shop name, email, password (with a show/hide button), Sign in button.
- [ ] On submit: `apiPost('auth/login.php', { email, password })`.
- [ ] Success: go to the first page for the role (cashier → POS, technician → Inventory, others → Dashboard).
- [ ] Error: show the API's message under the form. Re-enable the button.
- [ ] If already signed in (call `auth/me.php` on load), skip straight to the right page.

**Done when:** the seeded owner can sign in, wrong passwords show an error, and auto sign-out after 30 minutes of inactivity sends the user back here.

---

### P1-FE3-03 · POS page

**PRD:** SL-01, SL-02 · **Files:** `public/admin/pos.html`, `public/assets/js/admin/pos.js` · **Depends on:** P1-FE3-01, P1-BE1-02, P1-BE2-03

**Layout:** products on the left, cart on the right (on phones: cart below with a sticky "Total / Pay" bar).

**Steps**
- [ ] Search box (autofocus) searching by name, SKU or barcode with `apiGet('products.php?all=1&search=...')`. Show results as buttons.
- [ ] Barcode scanners type the code and press Enter: on Enter, if exactly one product matches, add it to the cart.
- [ ] Keep the cart in one array: `let cart = [{ product_id, name, price, qty, discount, stock }]`. After every change call one `renderCart()` function.
- [ ] Cart rows: name, price, qty with − / + buttons (can't go above stock or below 1), line discount input, remove button.
- [ ] Totals: subtotal, sale discount input, **total**.
- [ ] Payments section: "Add payment" adds a row (method dropdown with only the enabled methods from `settings.php`, amount, reference field for non-cash). Show "Remaining" and "Change" live.
- [ ] Complete Sale button is disabled until payments ≥ total. On click: `apiPost('sales.php', ...)`.
- [ ] Success: clear the cart and open the receipt (`receipt.html?id=...`) in a new tab. Error: show the message, keep the cart.
- [ ] Prices shown here are for display; the server calculates the real total.

**Done when:** a cashier on a phone can sell 2 items with cash + GCash in under 60 seconds and the receipt opens.

---

### P1-FE3-04 · Receipt page

**PRD:** SL-03 · **Files:** `public/admin/receipt.html` (new), `public/assets/js/admin/receipt.js` · **Depends on:** P1-BE2-04

**Steps**
- [ ] Read the id from the URL: `new URLSearchParams(location.search).get('id')`.
- [ ] Show: business name, address, phone, receipt no., date/time, cashier, item lines, subtotal, discount, total, each payment, change, "Thank you" message.
- [ ] Narrow layout (like a thermal receipt, ~80mm wide).
- [ ] Print button → `window.print()`. Add `@media print` rules that hide the button and admin layout, and force black text on white.
- [ ] "Save as PDF" works through the browser print dialog.

**Done when:** a printed / PDF receipt shows all the details and fits on one narrow page.

---

### P1-FE3-05 · Dashboard page

**PRD:** DB-01, DB-02, DB-03, DB-04, SL-06 · **Files:** `public/admin/dashboard.html`, `public/assets/js/admin/dashboard.js` · **Depends on:** P1-FE3-01, P1-BE1-04

**Steps**
- [ ] Range switch: Today / This week / This month → `apiGet('dashboard.php?range=...')`.
- [ ] KPI cards: total sales and number of transactions.
- [ ] Best sellers table and slow movers table.
- [ ] Low stock list with a link to the Inventory page.
- [ ] Daily sales bar chart made with plain HTML/CSS: each bar is a `<div>` whose `height` is `(day.total / maxTotal * 100) + '%'`. Show the amount as a label.
- [ ] Refresh button. Show "No sales yet" when empty.
- [ ] Cards stack in one column on phones.

**Done when:** after a POS sale, refreshing the dashboard shows the new total.

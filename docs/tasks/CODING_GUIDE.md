# Coding Guide

We are 6 people writing one app. The goal of this guide is simple: **anyone on the team should be able to open any file and understand it.**

If you are unsure about something, choose the simpler way.

---

## 1. General rules

1. **Simple over clever.** A plain `for` loop that everyone understands is better than a one-liner nobody can read.
2. **Clear names.** `$lowStockProducts` is better than `$lsp`. `totalPrice` is better than `tp`.
3. **Small functions.** If a function does not fit on your screen, split it.
4. **One job per file.** `products.php` only handles products. `pos.js` only runs the POS page.
5. **Return early.** Check for errors first and stop, so the main code is not deeply nested.
6. **Don't copy-paste big blocks.** If you need the same code twice, make a function.
7. **Use the shared helpers** (`Response`, `Auth`, `Database`, `api.js`). Don't write your own versions.
8. **Indent with 4 spaces in PHP, 2 spaces in JS / HTML / CSS.**

---

## 2. Comments

Write a comment only when the code does not explain itself — usually to say **why**, not **what**.

✅ Good — explains something you can't see from the code:

```php
// Lock the product rows so two cashiers can't sell the last item at the same time.
$stmt = $db->prepare('SELECT stock_qty FROM products WHERE id = ? FOR UPDATE');
```

```js
// GCash reference numbers are 13 digits.
if (reference.length !== 13) {
```

❌ Not needed — the code already says this:

```php
// get the user
$user = Auth::user();

// loop through products
foreach ($products as $product) {
```

❌ Don't make decorative comment boxes:

```js
/*************************************
 *********** CART SECTION ************
 *************************************/
```

A short heading comment is fine when a file has a few clear sections:

```css
/* Product cards */
```

---

## 3. PHP (backend)

### Naming

| Thing | Style | Example |
|-------|-------|---------|
| Variables | camelCase | `$sellingPrice`, `$lowStock` |
| Functions | camelCase | `getProductById()` |
| Classes | PascalCase | `Database`, `Auth` |
| Database columns | snake_case (from the schema) | `selling_price`, `is_published` |

### The standard endpoint layout

Every file in `public/api/` follows the same layout. Look at [`public/api/auth/login.php`](../../public/api/auth/login.php) for a real example.

```php
<?php

require_once __DIR__ . '/../../src/bootstrap.php';

Response::allowMethods(['GET', 'POST']);

$db = Database::connect();
$businessId = businessId();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    listFaqs($db, $businessId);
}

if ($method === 'POST') {
    $user = Auth::requireRole(['owner', 'manager']);
    Auth::checkCsrf();
    createFaq($db, $businessId);
}

function listFaqs($db, $businessId)
{
    $stmt = $db->prepare(
        'SELECT id, question, answer
         FROM faqs
         WHERE business_id = ? AND is_published = true
         ORDER BY sort_order'
    );
    $stmt->execute([$businessId]);

    Response::ok($stmt->fetchAll());
}

function createFaq($db, $businessId)
{
    $input = Response::readJson();
    $question = trim($input['question'] ?? '');
    $answer = trim($input['answer'] ?? '');

    if ($question === '' || $answer === '') {
        Response::error('Question and answer are required');
    }

    $stmt = $db->prepare(
        'INSERT INTO faqs (business_id, question, answer)
         VALUES (?, ?, ?)
         RETURNING id'
    );
    $stmt->execute([$businessId, $question, $answer]);

    Response::ok(['id' => $stmt->fetchColumn()], 201);
}
```

> `Response::ok()` and `Response::error()` stop the script (they call `exit`), so nothing after them runs.

### Database rules

- **Always use prepared statements with `?`.** Never put a variable inside the SQL string.

  ```php
  // ❌ NEVER — this allows SQL injection
  $db->query("SELECT * FROM products WHERE name = '$name'");

  // ✅ ALWAYS
  $stmt = $db->prepare('SELECT * FROM products WHERE name = ?');
  $stmt->execute([$name]);
  ```

- **Always filter by `business_id`.** Every table has it. Use `businessId()` from bootstrap.
- **Select only the columns you need.** Never send `cost_price` or `password_hash` to the public site.
- **Use a transaction** when one action changes several tables (e.g. a sale writes `sales`, `sale_items`, `payments`, `stock_movements` and updates `products`):

  ```php
  $db->beginTransaction();

  try {
      // ... several INSERT / UPDATE statements ...
      $db->commit();
  } catch (Exception $e) {
      $db->rollBack();
      throw $e;
  }
  ```

### Security checklist for every endpoint

- [ ] `Response::allowMethods([...])` at the top.
- [ ] Staff-only actions call `Auth::requireRole([...])` with the roles from the PRD.
- [ ] POST / PUT / DELETE by signed-in users call `Auth::checkCsrf()`.
- [ ] Input is checked (required fields, numbers are numbers, values are in the allowed list).
- [ ] Prepared statements only.

### Validating input

```php
$qty = (int) ($input['qty'] ?? 0);
if ($qty <= 0) {
    Response::error('Quantity must be at least 1');
}

$allowedMethods = ['cash', 'gcash', 'maya', 'card', 'bank'];
if (!in_array($method, $allowedMethods)) {
    Response::error('Unknown payment method');
}
```

---

## 4. JavaScript (frontend)

### Basics

- Use `const` by default, `let` only when the value changes. Never `var`.
- Use `async` / `await` with `try` / `catch` for API calls.
- One script per page, saved in `assets/js/pages/` (public) or `assets/js/admin/` (admin), loaded as a module:

  ```html
  <script type="module" src="assets/js/pages/products.js"></script>
  ```

### Naming

| Thing | Style | Example |
|-------|-------|---------|
| Variables & functions | camelCase | `cartItems`, `renderProducts()` |
| Constants | UPPER_SNAKE_CASE | `MAX_RESULTS` |
| Files | lowercase-with-dashes | `products.js`, `admin-layout.js` |
| CSS classes / ids | lowercase-with-dashes | `product-card`, `cart-total` |

### Calling the API

```js
import { apiGet } from '../api.js';

const productList = document.querySelector('#product-list');
const errorMessage = document.querySelector('#error-message');

async function loadProducts() {
  try {
    const products = await apiGet('products.php');
    renderProducts(products);
  } catch (error) {
    errorMessage.textContent = 'Could not load products. Please try again.';
  }
}

loadProducts();
```

### Showing data on the page — use `textContent`, not `innerHTML`

Data from the database can contain anything a user typed. If we put it in `innerHTML`, someone could inject a script. Build elements and use `textContent`:

```js
// ❌ Unsafe — a product named <img src=x onerror=alert(1)> would run code
card.innerHTML = '<h3>' + product.name + '</h3>';

// ✅ Safe
function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'card product-card';

  const title = document.createElement('h3');
  title.textContent = product.name;

  const price = document.createElement('p');
  price.textContent = formatPeso(product.selling_price);

  card.append(title, price);
  return card;
}
```

`innerHTML` is OK only for fixed HTML that **you** wrote with no data in it.

A `<template>` tag in the HTML is also a nice way to keep markup out of JS — clone it and fill it with `textContent`.

### Formatting money

```js
function formatPeso(amount) {
  return '₱' + Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}
```

### Loading and error states

Every page that loads data should show:
- a "Loading…" text while waiting,
- a friendly message if it fails,
- an "empty" message if there are no results (e.g. "No products match your search.").

---

## 5. HTML

- Use semantic tags: `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`.
- Every `<img>` needs an `alt`. Every input needs a `<label>`.
- Buttons that do something are `<button>`, links that go somewhere are `<a>`.
- Every page `<head>` starts like this:

  ```html
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Products | JVTEL Enterprise</title>
    <script src="assets/js/theme.js"></script>
    <link rel="stylesheet" href="assets/css/base.css">
    <link rel="stylesheet" href="assets/css/public.css">
  </head>
  ```

  Admin pages use `../assets/...` and `admin.css` instead of `public.css`.

---

## 6. CSS

- **Use the variables from `base.css`** for colors, spacing and radius. Never type a color like `#fff` directly — it will break dark mode.

  ```css
  /* ❌ */
  .product-card { background: #ffffff; color: #222; }

  /* ✅ */
  .product-card { background: var(--color-surface); color: var(--color-text); }
  ```

- **Mobile first.** Write the phone styles first, then add bigger screens with `min-width`:

  ```css
  .product-grid {
    display: grid;
    grid-template-columns: 1fr;
  }

  @media (min-width: 768px) {
    .product-grid {
      grid-template-columns: repeat(3, 1fr);
    }
  }
  ```

- Use class names, not ids, for styling.
- Put shared things (buttons, cards, forms) in `base.css`, public-only things in `public.css`, admin-only things in `admin.css`.
- Use Flexbox for rows of things, Grid for layouts and card lists.

---

## 7. Before you open a PR

- [ ] I tested it in the browser and it works.
- [ ] Every new file my change needs (JS modules, pages, migrations) is committed — `git status` shows nothing left over.
- [ ] I updated the docs (API reference, changelog) if I added or changed an endpoint, page or migration.
- [ ] I checked light **and** dark mode.
- [ ] I checked a 360px phone width.
- [ ] No `console.log` left behind (except on purpose).
- [ ] No commented-out old code.
- [ ] No passwords or API keys in the code.
- [ ] My commit messages use `feat:` / `fix:` / `style:` etc.

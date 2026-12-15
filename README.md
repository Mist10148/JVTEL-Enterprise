# MSMease

**A public shop website and a simple sales and inventory system for small businesses, built as our Web Development final project.**

The GitHub repository is named **JVTEL-Enterprise**; **MSMease** is the application name used in this project.

MSMease (from *MSME* + *ease*) gives a micro, small or medium enterprise two things on one shared database:

1. a **public website** where customers can browse products, see repair prices, check their warranty and ask a chatbot, and
2. a **staff system** where the shop records sales, tracks stock, looks after customers and warranty claims, and sees a daily summary.

Our pilot client is **JVTEL Enterprise**, a locally owned gadget retail and repair shop on the 2nd floor of Marymart Mall, Valeria Street, Iloilo City. JVTEL has been operating since 2000 and was officially established in 2005. It sells brand-new and pre-owned smartphones, accessories and other electronics, repairs mobile devices, and accepts cash and GCash.

> Full requirements are in the [Product Requirements Document](docs/PRD.md).

---

## Table of contents

- [Why we built it](#why-we-built-it)
- [What it does](#what-it-does)
- [Pages](#pages)
- [Tech stack](#tech-stack)
- [How it works](#how-it-works)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [User roles and access](#user-roles-and-access)
- [Security](#security)
- [Testing](#testing)
- [Team](#team)
- [Git workflow](#git-workflow)
- [Frontend conventions](#frontend-conventions)
- [Documentation](#documentation)
- [Known limitations and future work](#known-limitations-and-future-work)
- [License](#license)

---

## Why we built it

JVTEL has an active Facebook page (about 9.9K followers) but no official website. Before MSMease:

- Customers could only ask about products, prices and warranty through Messenger, and every question needed a manual reply.
- Sales and stock were written by hand or in spreadsheets, so nobody knew the exact stock level or what sold today.
- The owner had no single place to see today's sales and items that were running low.

MSMease gives staff a shared inventory and sales system. A sale in the POS lowers stock immediately, and the dashboard shows the current day. The public Products page displays a dated inventory snapshot.

## What it does

### For customers (public website)

- **Product catalog** using a local inventory snapshot and bundled photos. Search by keyword or filter by brand, category and price. Sort and page through the listings without a database connection.
- **Repair services** with JVTEL's starting-price list and how the repair process works.
- **Warranty checker**: enter an IMEI/serial number *or* a receipt number to see if a device is still covered, plus JVTEL's full warranty policy and the brand service centers.
- **Customer reviews**, FAQ with search, About, and Contact pages with the shop's phone numbers, email, address, hours and map.
- **AI chatbot** on every page that answers questions about hours, prices, products and warranty, and hands over to Messenger or the Contact page when it is unsure.
- **Light and dark mode** that remembers the visitor's choice.

### For staff (staff system)

- **Sign-in** with a show/hide password button and Caps Lock warning. Staff are signed out automatically after a period of inactivity.
- **Dashboard** with today's sales total, number of sales, and low-stock and out-of-stock items.
- **Point of sale (POS)**: search products, build a cart, apply a discount, split payment between cash and GCash, and optionally record IMEIs or serial numbers for covered devices.
- **Printable receipt** with an automatic receipt number (save as PDF through the browser's print dialog).
- **Inventory**: add and edit products, control which products the public API returns, adjust stock with a reason, and see every stock movement. Stock is counted only for gadgets.
- **Customers**: profiles with purchase and warranty history, notes and tags.
- **Warranty**: search warranty records, file claims, and approve, deny, repair or close them.
- **Staff directory** (owner only, read-only) and **Settings** (owner only) for the business profile, social links and checkout tax.
- **Staff assistant**: a chat on staff pages that answers stock questions, and today's sales for owners and managers.
- **Audit log**: important actions such as sales, stock adjustments and price, customer, warranty and settings changes are recorded with who did them.

## Pages

| Public website | Staff system (`/admin/`) |
|---|---|
| Home — `index.html` | Sign in — `login.html` |
| About — `about.html` | Dashboard — `dashboard.html` |
| Products — `products.html` | Point of sale — `pos.html` |
| Services — `services.html` | Receipt — `receipt.html` |
| Warranty — `warranty.html` | Inventory — `inventory.html` |
| Testimonials — `testimonials.html` | Customers — `customers.html` |
| FAQ — `faq.html` | Warranty — `warranty.html` |
| Contact — `contact.html` | Staff directory — `users.html` |
| | Settings — `settings.html` |

Every page and its features are listed in the [feature and page inventory](docs/FEATURES_PAGES_USE_CASES.md).

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, vanilla JavaScript (ES modules) |
| Backend | PHP 8.1+ (no framework, no Composer) |
| Database | PostgreSQL hosted on [Supabase](https://supabase.com) |
| AI | [Google Gemini API](https://ai.google.dev), called only from PHP |
| Auth | PHP sessions with `password_hash` / `password_verify` |

There is no build step and no `npm install`. Serve the `public/` folder with PHP and it runs.

## How it works

```
Browser (HTML + CSS + JS)  --fetch JSON-->  PHP API (public/api/*.php)  --PDO-->  Supabase PostgreSQL
                                                     |
                                                     +--cURL-->  Google Gemini (chatbots only)
```

- Pages are plain HTML with JavaScript modules. Pages that need live data use PHP endpoints through `assets/js/api.js`. The Products page uses `public/assets/js/pages/inventory-snapshot.js` and the photos in `public/assets/img/ProductPage_IMG/Product_IMG/`.
- Every PHP endpoint checks the HTTP method, the signed-in user's permission and the CSRF token before doing anything, and uses prepared statements only.
- Every table has a `business_id`, so the same app could serve other shops after the JVTEL pilot.
- Both chatbots use one simple keyword search over database facts (a small RAG) and ask Gemini to answer from those facts only. See [How the chatbot works](docs/AI_ARCHITECTURE.md).

## Project structure

```
JVTEL-Enterprise/
├── .env.example              # Template for environment variables (copy to .env)
├── README.md
├── docs/
│   ├── PRD.md                # Product requirements document
│   ├── API.md                # Endpoint reference and default role permissions
│   ├── CHANGELOG.md          # What changed, by date
│   ├── FEATURES_PAGES_USE_CASES.md
│   ├── SUPABASE_OPERATIONS.md
│   ├── AI_ARCHITECTURE.md    # How the chatbot works (simple RAG)
│   ├── tasks/                # Team checklist and coding guide
│   └── reference/            # Outline, feature list, verification report, JVTEL information
├── database/
│   ├── schema.sql            # Base PostgreSQL tables (run in the Supabase SQL editor)
│   ├── seed.sql              # Sample data for JVTEL Enterprise
│   ├── migrations/           # Apply in filename order (see SUPABASE_OPERATIONS.md)
│   └── verify_schema.sql     # Read-only deployment checks
├── Dockerfile, Caddyfile     # Vercel only: container that serves public/ with FrankenPHP
├── src/                      # PHP helpers, NOT web-accessible
│   ├── bootstrap.php         # Loads .env, starts the session, includes the helpers
│   ├── Env.php, Database.php, Response.php
│   ├── Auth.php              # Sign-in, sessions, feature permissions
│   ├── Audit.php             # Audit log writes
│   ├── Money.php             # Peso <-> centavo conversion shared by POS and Inventory
│   ├── SalesSummary.php      # Today's sales for the dashboard and assistant
│   ├── SimpleRag.php         # Chatbot: keyword retrieval + prompt + Gemini answer
│   ├── DbSessionHandler.php  # Sessions in the database for serverless hosts (Vercel)
│   └── Gemini.php            # Sends a prompt to Gemini, returns text
├── public/                   # Web root (point your server here)
│   ├── index.html, about.html, products.html, services.html, contact.html,
│   │   testimonials.html, warranty.html, faq.html
│   ├── admin/                # login, dashboard, pos, receipt, inventory,
│   │                         # customers, warranty, users (staff directory), settings
│   ├── api/                  # PHP JSON endpoints (see docs/API.md)
│   │   ├── auth/             # login.php, logout.php, me.php
│   │   └── ai/               # chatbot.php (public), assistant.php (staff)
│   └── assets/
│       ├── css/              # base (theme tokens), public, general (shared public parts),
│       │                     # one file per public page (home, about, …), admin,
│       │                     # sales-stock, product, ai
│       ├── img/              # Logo and page photos (WebP)
│       └── js/
│           ├── api.js        # fetch wrapper, CSRF, permissions, preview mode
│           ├── theme.js      # light/dark mode (loaded in <head>)
│           ├── nav.js        # public header and footer
│           ├── chatbot.js, chat-widget.js   # public chat
│           ├── loading.js, reveal.js, scroll-top.js, product-card.js,
│           │   reviews.js, visit.js         # shared public helpers
│           ├── pages/        # one script per public page, plus common.js and
│           │                 # offline fallbacks (faq-fallback.js, repair-fallback.js)
│           └── admin/        # shell.js + workspace.js (staff layout), one script per screen
├── tests/                    # PHP test and the regression/smoke checklists
└── uploads/                  # Local uploads (contents git-ignored)
```

## Getting started

### Prerequisites

- **PHP 8.1+** with the `pdo_pgsql`, `pgsql`, `curl` and `mbstring` extensions enabled.
  - Using XAMPP? Open `php.ini` and remove the `;` in front of `extension=pdo_pgsql`, `extension=pgsql` and `extension=curl`, then restart Apache.
- A free **Supabase** project — <https://supabase.com>
- A **Google Gemini API key** (optional) — <https://aistudio.google.com/app/apikey>. Without it, the chatbots answer with the best matching fact.
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Mist10148/JVTEL-Enterprise.git
cd JVTEL-Enterprise
git checkout school-prototype
```

### 2. Configure environment variables

```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Open `.env` and fill in your Supabase database credentials and, if you have one, your Gemini API key (see [Environment variables](#environment-variables)).

### 3. Set up the database

1. In the Supabase dashboard, open **SQL Editor**.
2. Run [`database/schema.sql`](database/schema.sql).
3. Run [`database/seed.sql`](database/seed.sql) for JVTEL's sample data.
4. Run every file in `database/migrations/` in filename order. The public products API and checkout rely on migration 009, and reviews rely on migration 010. See [Supabase operations](docs/SUPABASE_OPERATIONS.md).
5. Run [`database/verify_schema.sql`](database/verify_schema.sql) and fix any failing row.

Default seeded owner account. **Change this password before showing the site to anyone else:**

| Email | Password |
|-------|----------|
| `owner@jvtel.local` | `ChangeMe123!` |

### 4. Run the app

**Option A — PHP built-in server (simplest):**

```bash
php -S localhost:8000 -t public
```

Then open:

- Public website: <http://localhost:8000>
- Staff sign-in: <http://localhost:8000/admin/login.html>

**Option B — XAMPP:** copy the project into `htdocs/` and browse to `http://localhost/JVTEL-Enterprise/public/`. Set `APP_URL` in `.env` to match. You can also run Option A with XAMPP's PHP: `C:\xampp\php\php.exe -S localhost:8000 -t public`.

**Option C — look at the staff screens without a database:** open any staff page on `localhost` with `?preview=1` (for example `http://localhost:8000/admin/dashboard.html?preview=1`). It uses sample data saved only in the browser tab. See [tests/README.md](tests/README.md).

### Deploying to Vercel

Vercel has no built-in PHP support, so the site runs on Vercel's **Container Runtime** (beta, available on Hobby). Vercel builds the root [`Dockerfile`](Dockerfile) on every deploy and sends all traffic to it. The image runs FrankenPHP (Caddy with PHP 8.4), and the [`Caddyfile`](Caddyfile) serves only `public/`, so `src/` and `.php` source are never downloadable. [`.dockerignore`](.dockerignore) keeps `.env` out of the image. Local servers don't use either file.

The earlier setup used the community runtime `vercel-php`. Its repository was archived in October 2026, and since a Vercel platform change every PHP request on it fails with `FUNCTION_INVOCATION_FAILED` ([vercel-community/php#650](https://github.com/vercel-community/php/issues/650)).

1. Apply migration `011_php_sessions.sql`. Each container keeps its own files, so sessions are stored in the database (the image sets `SESSION_DRIVER=database`).
2. In Vercel, choose **Add New → Project** and import the GitHub repository, keeping the repository root as the root directory. Vercel detects the `Dockerfile` and selects the **Container** preset. For a project first set up with another preset, change the framework preset to Container under **Settings → Build and Deployment**.
3. Under **Settings → Environment Variables**, add every key from `.env.example`. Use `APP_ENV=production`, `APP_DEBUG=false`, the deployed address for `APP_URL`, and the Supabase **pooler** host for `DB_HOST`. `.env` is never uploaded (see [`.vercelignore`](.vercelignore)). Don't set `PORT`; the container listens on 80, Vercel's default.
4. Under **Settings → Git**, set the production branch to the branch you deploy, or use the preview URL that Vercel creates for each push.
5. After deploying, check that `/api/site.php` returns JSON. Then sign in at `/admin/login.html` and open several staff pages to confirm the session holds.

Containers with no traffic scale down after 5 minutes in production (30 seconds in previews), so the first request after a quiet period is slower.

## Environment variables

| Variable | Description |
|----------|-------------|
| `APP_NAME` | App display name (reserved) |
| `APP_ENV` | `development` or `production`. In `production` the session cookie is sent over HTTPS only. |
| `APP_DEBUG` | `true` shows detailed errors (use `false` in production) |
| `APP_URL` | Base URL of the app (reserved) |
| `APP_TIMEZONE` | PHP timezone, default `Asia/Manila`. "Today" on the dashboard uses this. |
| `SESSION_NAME` / `SESSION_LIFETIME` | Session cookie name, and the number of seconds without activity before staff are signed out (default 1800 = 30 minutes) |
| `SESSION_DRIVER` | `file` (PHP session files) or `database` (the `php_sessions` table, migration 011). Defaults to `database` on Vercel and `file` everywhere else. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE` | Supabase PostgreSQL connection (Project Settings → Database) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Reserved for Supabase Storage (product photos); not used yet |
| `GEMINI_API_KEY` | Google Gemini API key — **server-side only**. Optional. |
| `GEMINI_MODEL` | Gemini model name, default `gemini-2.5-flash` |
| `GEMINI_TEMPERATURE`, `GEMINI_MAX_OUTPUT_TOKENS`, `GEMINI_TIMEOUT_SECONDS` | Generation settings and request timeout |
| `AI_MESSAGES_PER_WINDOW`, `AI_WINDOW_SECONDS` | Chatbot rate limit per browser session (default 20 messages per 10 minutes) |
| `DEFAULT_BUSINESS_ID` | Shop used by the public website (JVTEL = `1`) |

> Never commit `.env`. It is already listed in `.gitignore`.

## User roles and access

Access is checked by the server on every request, and the staff menu hides what a role cannot open. The owner can switch modules off and adjust role permissions in the database (`settings.modules` and `role_permissions`).

| Role | Who | Can use |
|---|---|---|
| **Owner** | Business owner | Everything, including Settings and the Staff directory |
| **Manager** | Store supervisor | Dashboard, POS and receipts, Inventory (with cost), Customers, Warranty (approves and denies claims) |
| **Cashier** | Front-desk staff | POS and receipts, Inventory (view, no cost), Customers (view and add), Warranty (view) |
| **Technician** | Repair staff | Inventory (repair parts, view), Customers (view), Warranty claims for their own repairs |
| **Bookkeeper** | Accountant | Dashboard |

The staff directory is read-only. Creating accounts and changing roles, status or passwords are planned for a later version. The full permission table is in the [API reference](docs/API.md#default-permissions-by-role).

## Security

- Passwords are stored with `password_hash`; sign-in takes the same time whether or not the email exists.
- The session ID changes on sign-in. Sessions end after `SESSION_LIFETIME` seconds of inactivity, and staff pages sign out on their own at the same time.
- Every signed-in change (`POST`/`PUT`) needs a CSRF token; `api.js` sends it automatically.
- SQL uses prepared statements only. Every query is limited to the shop's `business_id`.
- Public endpoints never return cost prices, exact stock counts, customer details or password hashes. The public chatbot never sees them either.
- The Gemini key stays on the server. `.env` and `src/` are outside the web root.
- The public warranty checker and both chatbots are rate-limited per browser session.

## Testing

```bash
php tests/simple_rag_test.php                 # chatbot search, prompt and fallback (no database needed)
php -l public/api/sales.php                   # lint each changed PHP file
node --check public/assets/js/admin/pos.js    # check each changed JS file
```

[tests/README.md](tests/README.md) has the regression checklist (checkout, warranty, roles, themes, 360 px phone width) and the live smoke test for the development database.

## Team

| Member | Role | Responsible for |
|---|---|---|
| **Carlos John C. Aristoki** | Lead / AI / Database | Architecture, Supabase/PostgreSQL schema and migrations, both chatbots, integration review |
| **Sol Vincent C. Sartaguda** | Full-stack Developer 1 | Public website pages, customers, and warranty |
| **Julia D. Zacal** | Full-stack Developer 2 | Products, inventory, POS and receipts |
| **Czarina A. Maningo** | Full-stack Developer 3 | Sign-in, dashboard, settings and the staff directory |
| **Aisha Jannah F. Ayo** | UX/UI Designer | User flows, wireframes, design system and screen quality checks |
| **Jake S. Occeña** | Frontend implementation | Shared layouts and components, responsive behavior and visual polish |

Who owns each checklist item is in [docs/tasks/](docs/tasks/README.md).

## Git workflow

- `main` holds working code; the school prototype is developed on `school-prototype`.
- Create a branch per feature: `feature/pos-checkout`, `fix/login-redirect`.
- Use clear commit messages: `feat:`, `fix:`, `docs:`, `chore:`, `style:`, `refactor:`.
- Commit every file your change needs (new JS modules, pages, migrations). Run the page once from a fresh clone before pushing.
- Open a pull request into `main`, go through the [PR checklist](docs/tasks/CODING_GUIDE.md#7-before-you-open-a-pr), and have a teammate review it.
- Update the docs and tick your checklist items only after they are verified.

## Frontend conventions

Public pages load `base.css` for site-wide tokens and defaults, then `public.css` for the public layout, and `general.css` for reusable public components. Page or feature styles, such as `home.css` or `product.css`, load afterwards. Staff pages use `admin.css` (and `sales-stock.css` for POS, inventory and receipts). Always use the color variables from `base.css` so dark mode keeps working.

Reusable public components:

- **Buttons:** `btn btn-primary general-button` for a filled action, `btn general-button general-button-outline` for an outlined one.
- **Feature card:** `feature-card` with a `feature-icon` and `feature-content` holding a `feature-title` and `feature-description`. `feature-card-mint` adds a mint background.
- **Catalog card:** `catalog-card` with `catalog-card-image`, `catalog-card-badges`, `catalog-card-brand`, `catalog-card-name`, `catalog-card-description` and `catalog-card-footer` (built by `product-card.js`).
- **Service card:** `service-card` with `service-card-icon`, `service-card-title`, `service-card-description` and `service-card-footer`.
- **Review card:** `review-card` with its stars, message and caption classes (built by `reviews.js`).
- **Scroll to top:** `scroll-top-button`; the page script owns when it appears.

Keep grids, section backgrounds and page-specific positioning in the page stylesheet. The full rules are in the [coding guide](docs/tasks/CODING_GUIDE.md).

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [API reference](docs/API.md) — endpoints, actions and default role permissions
- [Changelog](docs/CHANGELOG.md)
- [Features, pages and use cases](docs/FEATURES_PAGES_USE_CASES.md)
- [Supabase operations](docs/SUPABASE_OPERATIONS.md) — setup, migrations, deployment checks
- [How the chatbot works](docs/AI_ARCHITECTURE.md) — the simple RAG behind both chatbots
- [Tests and smoke checklist](tests/README.md) — including staff preview mode
- [Team tasks](docs/tasks/README.md) — who does what, the prototype checklist and the [coding guide](docs/tasks/CODING_GUIDE.md)
- [JVTEL Enterprise website documentation (PDF)](docs/website-documentation/JVTEL%20Enterprise_Website%20Documentation.pdf)
- [Project outline](docs/reference/Outline.docx) and [feature list](docs/reference/Feature%20List.docx)
- [Business verification report — JVTEL Enterprise](docs/reference/JVTEL_Business-Verification-Report.pdf)
- [JVTEL business information](docs/reference/JVTEL_BUSINESS_INFO.md) — history, products, warranty policy, service centers, repair prices
- [JVTEL inventory reference](docs/reference/JVTEL_Inventory_2026-11-08.xlsx) — dated stock and sales snapshot; contains device identifiers, so share it only with approval 

## Known limitations and future work

- **Waiting on JVTEL:** repair turnaround times, the confirmed Messenger and Facebook links, VAT status, logo and store photos, and its own FAQ list.
- **Planned later:** staff account management (create accounts, change roles, reset passwords), a repair status tracker for customers, product photo uploads to Supabase Storage, and a stored contact form (the Contact page currently opens the visitor's email app).
- **Prototype shortcuts:** rate limits are kept per browser session, device identifiers are optional at checkout, and receipts are not yet BIR-certified (the format must be confirmed with an accountant before going live).

## License

Developed as a Web Development final project for academic purposes. All JVTEL Enterprise names and business details belong to their owner.

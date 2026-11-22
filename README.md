# MSMease

**School prototype: a public shop website and a sales and inventory application.**

MSMease is a public website plus a simple sales and inventory system for micro, small and medium enterprises. It is piloted with **JVTEL Enterprise**, a locally owned gadget retail and repair shop at Marymart Mall, Iloilo City, operating since 2000. JVTEL sells brand-new and pre-owned smartphones, accessories and other electronics, repairs mobile devices, and accepts cash and GCash. It has an active Facebook page (~9.9K followers) but no official website; MSMease fills that gap and gives the shop a simple system for sales and stock.

> Full requirements are in the [Product Requirements Document](docs/PRD.md).

---

## Table of contents

- [School prototype scope](#school-prototype-scope)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [User roles](#user-roles)
- [Roadmap](#roadmap)
- [Git workflow](#git-workflow)
- [Documentation](#documentation)
- [License](#license)

---

## School prototype scope

- **Public website:** Home, About, Products (search and filters), Services, Contact, Testimonials, Warranty (with warranty checker), FAQ, light/dark mode and an AI chatbot.
- **Staff system:** Login, Dashboard, POS with split payments, printable Receipt, Inventory, Customers, Warranty claims, a read-only Staff directory, Settings and an AI staff assistant. Staff account creation and access changes are deferred to a future implementation.

Every page and its features are listed in the [feature and page inventory](docs/FEATURES_PAGES_USE_CASES.md).

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES modules) |
| Backend | PHP 8.1+ (no framework, no Composer) |
| Database | PostgreSQL hosted on [Supabase](https://supabase.com) |
| File storage | Supabase Storage |
| AI | [Google Gemini API](https://ai.google.dev) |
| Auth | PHP sessions + `password_hash` |

No build step, no `npm install` — open the pages through a PHP server and it runs.

## Project structure

```
MSMease/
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
│   └── reference/            # Original outline, feature list, business verification report
├── database/
│   ├── schema.sql            # Base PostgreSQL tables (run in Supabase SQL editor)
│   ├── seed.sql              # Sample data for JVTEL Enterprise
│   ├── migrations/           # Apply in filename order (see SUPABASE_OPERATIONS.md)
│   └── verify_schema.sql     # Read-only deployment checks
├── src/                      # PHP helpers — NOT web-accessible
│   ├── bootstrap.php         # Loads .env, starts session, includes helpers
│   ├── Env.php, Database.php, Response.php
│   ├── Auth.php              # Login, session, feature permissions
│   ├── Audit.php             # Audit log writes
│   ├── SimpleRag.php         # Chatbot: keyword retrieval + prompt + Gemini answer
│   └── Gemini.php            # Sends a prompt to Gemini, returns text
├── public/                   # Web root (point your server here)
│   ├── index.html, about.html, products.html, services.html, contact.html,
│   │   testimonials.html, warranty.html, faq.html
│   ├── admin/                # login, dashboard, pos, receipt, inventory,
│   │                         # customers, warranty, staff directory, settings
│   ├── api/                  # PHP JSON endpoints (see docs/API.md)
│   │   ├── auth/             # login.php, logout.php, me.php
│   │   └── ai/               # chatbot.php (public), assistant.php (staff)
│   └── assets/
│       ├── css/              # base, public, admin, sales-stock, product, ai
│       └── js/               # api.js, theme.js, nav.js (public shell), chatbot.js,
│                             # pages/ (public), admin/ (shell.js + one script per screen)
├── tests/                    # PHP tests and the live smoke checklist
└── uploads/                  # Local uploads (contents git-ignored)
```

## Getting started

### Prerequisites

- **PHP 8.1+** with the `pdo_pgsql`, `pgsql`, `curl` and `mbstring` extensions enabled
  - Using XAMPP? Open `php.ini` and remove the `;` in front of `extension=pdo_pgsql`, `extension=pgsql` and `extension=curl`, then restart Apache.
- A free **Supabase** project — <https://supabase.com>
- A **Google Gemini API key** — <https://aistudio.google.com/app/apikey>
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Mist10148/MSMease.git
cd MSMease
```

### 2. Configure environment variables

```bash
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Open `.env` and fill in your Supabase database credentials and Gemini API key (see [Environment variables](#environment-variables)).

### 3. Set up the database

1. In the Supabase dashboard, open **SQL Editor**.
2. Paste and run the contents of [`database/schema.sql`](database/schema.sql).
3. Paste and run [`database/seed.sql`](database/seed.sql) for sample data.
4. Apply the migrations in the order listed in [Supabase operations](docs/SUPABASE_OPERATIONS.md). The public catalog and checkout use the stock rules from migration 009.

Default seeded owner account (change the password after the first login):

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
- ERP login: <http://localhost:8000/admin/login.html>

**Option B — XAMPP:** copy the project into `htdocs/` and browse to `http://localhost/MSMease/public/`. Set `APP_URL` in `.env` to match.

## Environment variables

| Variable | Description |
|----------|-------------|
| `APP_NAME` | App display name |
| `APP_ENV` | `development` or `production` |
| `APP_DEBUG` | `true` shows detailed errors (use `false` in production) |
| `APP_URL` | Base URL of the app |
| `APP_TIMEZONE` | PHP timezone, default `Asia/Manila` |
| `SESSION_NAME` / `SESSION_LIFETIME` | Session cookie name and inactivity timeout (seconds) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE` | Supabase PostgreSQL connection (Project Settings → Database) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project API. Reserved; not used on this branch. |
| `SUPABASE_STORAGE_BUCKET` | Reserved for product photos (not used yet) |
| `GEMINI_API_KEY` | Google Gemini API key — **server-side only**. Optional: without it the chatbots show the best matching fact. |
| `GEMINI_MODEL` | Gemini model name, default `gemini-2.5-flash` |
| `GEMINI_TEMPERATURE`, `GEMINI_MAX_OUTPUT_TOKENS`, `GEMINI_TIMEOUT_SECONDS` | Generation settings and request timeout |
| `AI_MESSAGES_PER_WINDOW`, `AI_WINDOW_SECONDS` | Chatbot rate limit per browser session (default 20 messages per 10 minutes) |
| `DEFAULT_BUSINESS_ID` | Tenant used by the public website (JVTEL = `1`) |

> Never commit `.env`. It is already listed in `.gitignore`.

## User roles

The seeded owner account has full admin access. Other roles (manager, cashier, technician or bookkeeper) have limited access enforced by the server. The Staff directory is visible to the owner and displays staff records; creating accounts or changing their roles, status or passwords is deferred to a future implementation.

## Roadmap

The remaining work is tracked in the [prototype checklist](docs/tasks/prototype-tasks.md).

## Git workflow

- `main` holds working code.
- Create a branch per feature: `feature/pos-checkout`, `fix/login-redirect`.
- Use clear commit messages: `feat:`, `fix:`, `docs:`, `chore:`, `style:`, `refactor:`.
- Commit every file your change needs (new JS modules, pages, migrations) — run the page once from a fresh clone before pushing.
- Open a pull request into `main`, go through the [PR checklist](docs/tasks/CODING_GUIDE.md#7-before-you-open-a-pr), and have a teammate review it.
- Update the docs and tick your checklist items only after they are verified.

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [API reference](docs/API.md) — endpoints, actions and default role permissions
- [Changelog](docs/CHANGELOG.md)
- [Features, pages and use cases](docs/FEATURES_PAGES_USE_CASES.md)
- [Supabase operations](docs/SUPABASE_OPERATIONS.md) — setup, migrations, deployment checks
- [Tests and smoke checklist](tests/README.md) — including admin preview mode
- [How the chatbot works](docs/AI_ARCHITECTURE.md) — the simple RAG behind both chatbots
- [Team tasks](docs/tasks/README.md) — who does what, the prototype checklist and coding guide
- [Project outline](docs/reference/Outline.docx)
- [Feature list](docs/reference/Feature%20List.docx)
- [Business verification report — JVTEL Enterprise](docs/reference/WEB%20DEV%20FINAL%20PROJECT.pdf)
- [JVTEL business information](docs/reference/JVTEL_BUSINESS_INFO.md) — history, products, warranty policy, service centers, repair prices
- [JVTEL inventory reference](docs/reference/JVTEL_Inventory_2026-11-08.xlsx) — dated stock and sales snapshot; contains device identifiers and requires approval before sharing

## License

Developed as a Web Development final project for academic purposes. All JVTEL Enterprise names and business details belong to their owner.

## Public CSS organization

Public pages load `base.css` for site-wide tokens and defaults, then `public.css` for the public layout, and `general.css` for reusable public components. Page or feature styles, such as `home.css` or `product.css`, load afterwards. Admin pages keep their own `admin.css` styling.

Use `btn btn-primary general-button` for a filled public action and `btn general-button general-button-outline` for an outlined action. A `feature-card` contains a `feature-icon` and `feature-content` with a `feature-title` and `feature-description`. Keep page-specific positioning in the page stylesheet; use the shared theme variables for colors.

The reusable `catalog-card` component uses `catalog-card-image`, `catalog-card-badges`, `catalog-card-brand`, `catalog-card-name`, `catalog-card-description`, and `catalog-card-footer`; see the homepage renderer for an example. Keep grids and section backgrounds in the page stylesheet. Product information should come from the API, with missing fields omitted.

Use `service-card` with `service-card-icon`, `service-card-title`, `service-card-description`, and `service-card-footer` for reusable repair cards; the homepage renderer demonstrates pricing and inquiry links. Keep page grids and backgrounds in their page stylesheet.

The `scroll-top-button` class provides the reusable circular control; the homepage script owns its visibility threshold and scrolling behavior.

Use `review-card` with its stars, message, and caption classes for customer reviews. The `feature-card-mint` variant adds a mint background to the shared feature card.

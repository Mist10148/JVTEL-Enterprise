# MSMease

**An AI-powered web application for MSME sales, inventory, and service management with role-based access and real-time reporting.**

MSMease is a mini ERP plus a public website for micro, small and medium enterprises. It is piloted with **JVTEL Enterprise**, a gadget retail and repair shop at Marymart Mall, Iloilo City. JVTEL has an active Facebook page (~9.9K followers) but no official website; MSMease fills that gap and gives the shop a simple system for sales, stock and repairs.

> Full requirements are in the [Product Requirements Document](docs/PRD.md).

---

## Table of contents

- [Features](#features)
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

## Features

### Public website (for customers)

| Page / feature | Description | Status |
|----------------|-------------|--------|
| Home | Hero, featured products, repair services, store hours, reviews | ✅ |
| About | Shop story, what we do, location and map link | ✅ |
| Products | Live catalog from inventory with prices and in-stock status | ✅ |
| Services | Phone, laptop and tablet repairs and how a repair works | ✅ |
| Contact | Phone, email, hours, map and an inquiry form | ✅ |
| Testimonials | Approved customer reviews and a review form | ✅ (photos planned) |
| Warranty check | Coverage lookup by IMEI/serial or receipt/job number | ✅ |
| FAQ | Searchable FAQ with an entry to the **reviewed-content chatbot** | ✅ |
| Repair tracker | Repair progress by job number | ✅ |
| Search & filters | Keyword, brand, category, price and availability filters | ✅ |
| Light / dark mode | Theme toggle that remembers the visitor's choice | ✅ |

### Internal ERP (for staff and owner)

| Module | Description | Status |
|--------|-------------|--------|
| Sales & POS | Checkout, split payments (cash, GCash, Maya, card, bank), printable receipts, sales history | ✅ (returns planned) |
| Inventory | Stock, low-stock alerts, adjustments with movement history, variants | ✅ (IMEI units planned) |
| Repairs | Intake, status workflow, technician assignment, parts, release, payments | ✅ |
| Customers & Warranty | Customer history, warranty records and claims | ✅ |
| Website inbox | Contact messages and review approval | ✅ |
| Dashboard | Today's sales, low stock, repair workload | ✅ (best sellers planned) |
| Accounting & Reports | Ledger, journals, expenses, financial and operational reports with CSV export | ✅ |
| Users, Permissions & Audit | Staff accounts, owner-editable role permissions, audit log | ✅ |
| Settings | Business profile and checkout tax | ✅ (logo, payment methods, appearance planned) |
| Purchasing | Suppliers, purchase orders, goods receipt | ⏳ Planned |
| AI assistant | Role-aware staff assistant powered by **Gemini** | ✅ |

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
│   ├── SUPABASE_OPERATIONS.md, AI_*.md, RAG_ARCHITECTURE.md, ai-evals.jsonl
│   ├── tasks/                # Team phases, checklists and coding guide
│   └── reference/            # Original outline, feature list, business verification report
├── database/
│   ├── schema.sql            # Base PostgreSQL tables (run in Supabase SQL editor)
│   ├── seed.sql              # Sample data for JVTEL Enterprise
│   ├── migrations/           # 001–006, apply in filename order
│   └── verify_schema.sql     # Read-only deployment checks
├── src/                      # PHP helpers — NOT web-accessible
│   ├── bootstrap.php         # Loads .env, starts session, includes helpers
│   ├── Env.php, Database.php, Response.php
│   ├── Auth.php              # Login, session, feature permissions
│   ├── Audit.php             # Audit log writes
│   ├── PublicForms.php       # Spam/rate-limit guard for public forms
│   └── Gemini.php, Rag.php, AiChat.php, AiPolicy.php, AiTools.php
├── public/                   # Web root (point your server here)
│   ├── index.html, about.html, products.html, services.html, contact.html,
│   │   testimonials.html, warranty.html, faq.html, track.html
│   ├── admin/                # ERP: login, dashboard, pos, receipt, sales-history, inventory,
│   │                         # repairs, customers, warranty, website, accounting, reports,
│   │                         # users, permissions, settings, audit, assistant
│   ├── api/                  # PHP JSON endpoints (see docs/API.md)
│   │   ├── auth/             # login.php, logout.php, me.php
│   │   └── ai/               # chatbot.php, assistant.php, settings.php, knowledge.php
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
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project API (server-side AI knowledge uploads). `SUPABASE_ANON_KEY` is reserved and not used yet. |
| `SUPABASE_STORAGE_BUCKET` | Reserved for product / testimonial / repair photos (not used yet); AI knowledge files use `RAG_STORAGE_BUCKET` |
| `GEMINI_API_KEY` | Google Gemini API key — **server-side only** |
| `GEMINI_MODEL` | Gemini model name, default `gemini-2.5-flash` |
| `GEMINI_TEMPERATURE`, `GEMINI_MAX_OUTPUT_TOKENS` | Generation settings |
| `GEMINI_TIMEOUT_SECONDS`, `GEMINI_EMBEDDING_MODEL` | Gemini request timeout and retrieval embedding model |
| `RAG_*`, `AI_*_WINDOW_*` | Knowledge chunking, retrieval, upload, and rate-limit settings |
| `DEFAULT_BUSINESS_ID` | Tenant used by the public website (JVTEL = `1`) |

> Never commit `.env`. It is already listed in `.gitignore`.

## User roles

| Role | Can access by default |
|------|-----------|
| Owner | Everything, including settings, staff accounts and role permissions |
| Manager | Dashboard, POS, inventory, repairs, customers, warranty (approves claims), website inbox, reports, audit log |
| Cashier | POS, receipts, sales history, customer lookup, repair intake and payments, stock view (no cost/profit) |
| Technician | Own repair jobs, repair-parts inventory (no cost), customers (view), warranty claims |
| Bookkeeper | Dashboard, accounting and all reports |

The owner can change these on **Admin → Permissions**. Roles are enforced on the server in every API endpoint (see [API reference](docs/API.md)); the admin menu only shows what the user may open, and the AI assistant only sees data the signed-in user's role allows.

## Roadmap

| Phase | Scope | Status |
|-------|-------|--------|
| 1 — MVP | Public website, catalog, inventory, POS, receipts, dashboard, basic settings, light/dark mode, public FAQ chatbot | 🚧 Built; final checks in progress |
| 2 | Repairs & tracker, warranty, customers, purchasing, roles & audit log, staff AI assistant | 🚧 Purchasing, returns and IMEI units remaining |
| AI — Dedicated architecture | Staff AI integration, safe drafting, configuration, evaluations, reusable workspace | ✅ Done |
| 3 | Accounting, reconciliation, financial statements, full settings | 🚧 Accounting and reports built; reconciliation and full settings remaining |
| 4 | AI forecasting, multi-branch, offline POS (PWA), SMS notifications | ⏳ Planned |

Progress per person is tracked in the [phase checklists](docs/tasks/README.md); changes are listed in the [changelog](docs/CHANGELOG.md).

## Git workflow

- `main` holds working code.
- Create a branch per feature: `feature/pos-checkout`, `fix/login-redirect`.
- Use clear commit messages: `feat:`, `fix:`, `docs:`, `chore:`, `style:`, `refactor:`.
- Commit every file your change needs (new JS modules, pages, migrations) — run the page once from a fresh clone before pushing.
- Open a pull request into `main`, go through the [PR checklist](docs/tasks/CODING_GUIDE.md#7-before-you-open-a-pr), and have a teammate review it.
- Update the docs and tick your phase checklist items only after they are verified.

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [API reference](docs/API.md) — endpoints, actions and default role permissions
- [Changelog](docs/CHANGELOG.md)
- [Features, pages and use cases](docs/FEATURES_PAGES_USE_CASES.md)
- [Supabase operations](docs/SUPABASE_OPERATIONS.md) — setup, migrations, deployment checks
- [Tests and smoke checklist](tests/README.md) — including admin preview mode
- [AI architecture](docs/AI_ARCHITECTURE.md) · [AI implementation plan](docs/AI_IMPLEMENTATION_PLAN.md) · [RAG architecture](docs/RAG_ARCHITECTURE.md) · [AI fine-tuning readiness](docs/AI_FINE_TUNING_READINESS.md)
- [Team tasks by phase](docs/tasks/README.md) — who does what, coding guide and git workflow
- [Project outline](docs/reference/Outline.docx)
- [Feature list](docs/reference/Feature%20List.docx)
- [Business verification report — JVTEL Enterprise](docs/reference/WEB%20DEV%20FINAL%20PROJECT.pdf)

## License

Developed as a Web Development final project for academic purposes. All JVTEL Enterprise names and business details belong to their owner.

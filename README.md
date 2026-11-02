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

| Page / feature | Description |
|----------------|-------------|
| Home | Hero banner, featured products, services overview, store hours |
| About | Shop story, team and location map |
| Products | Live catalog from inventory with prices and stock status |
| Services | Repair services with turnaround times and starting prices |
| Contact | Phone, email, Messenger link and contact form |
| Testimonials | Customer reviews with photos (admin-approved) |
| Warranty & Guarantee | Coverage details and warranty checker (IMEI / receipt no.) |
| FAQ & Inquiry | Searchable FAQ with an **AI chatbot (Gemini)** |
| Repair tracker | Check repair progress by job number |
| Search & filters | Keyword search, brand, category, price and availability filters |
| Light / dark mode | Theme toggle that remembers the visitor's choice |

### Internal ERP (for staff and owner)

| Module | Description |
|--------|-------------|
| Sales & POS | Checkout, split payments (cash, GCash, Maya, card, bank), receipts, returns |
| Inventory | Real-time stock, low-stock alerts, variants, IMEI/serial tracking |
| Repairs | Job tickets, status workflow, technician assignment, parts and labor |
| Purchasing | Suppliers, purchase orders, goods receipt |
| Accounting | Auto-posted ledger, AR/AP, expenses, financial statements |
| Dashboard | Today's sales, best sellers, profit, low stock, repair board |
| Customers & Warranty | Customer history, warranty records and claims |
| Users & Audit | Role-based access and an audit log of changes |
| Settings | Business profile, payment methods, tax, appearance |
| AI assistant | Role-aware staff assistant powered by **Gemini** |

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
├── .gitignore
├── README.md
├── docs/
│   ├── PRD.md                # Product requirements document
│   └── reference/            # Original outline, feature list, business verification report
├── database/
│   ├── schema.sql            # PostgreSQL tables (run in Supabase SQL editor)
│   └── seed.sql              # Sample data for JVTEL Enterprise
├── src/                      # PHP helpers — NOT web-accessible
│   ├── bootstrap.php         # Loads .env, starts session, includes helpers
│   ├── Env.php               # .env file loader
│   ├── Database.php          # PDO connection to Supabase PostgreSQL
│   ├── Response.php          # JSON response helpers
│   ├── Auth.php              # Login, session and role checks
│   └── Gemini.php            # Google Gemini API client
├── public/                   # Web root (point your server here)
│   ├── index.html            # Home
│   ├── about.html
│   ├── products.html
│   ├── services.html
│   ├── contact.html
│   ├── testimonials.html
│   ├── warranty.html
│   ├── faq.html
│   ├── track.html            # Repair status tracker
│   ├── admin/                # Internal ERP pages
│   │   ├── login.html
│   │   ├── dashboard.html
│   │   ├── pos.html
│   │   ├── inventory.html
│   │   ├── repairs.html
│   │   └── settings.html
│   ├── api/                  # PHP JSON endpoints
│   │   ├── auth/             # login.php, logout.php, me.php
│   │   ├── ai/               # chatbot.php (public), assistant.php (staff)
│   │   ├── products.php
│   │   ├── inventory.php
│   │   ├── sales.php
│   │   ├── repairs.php
│   │   ├── warranty.php
│   │   ├── testimonials.php
│   │   ├── inquiries.php
│   │   ├── dashboard.php
│   │   └── settings.php
│   └── assets/
│       ├── css/              # base.css, public.css, admin.css
│       ├── js/               # api.js, theme.js, nav.js, chatbot.js, pages/, admin/
│       └── img/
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
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project API (used for Storage uploads) |
| `SUPABASE_STORAGE_BUCKET` | Bucket for product / testimonial / repair photos |
| `GEMINI_API_KEY` | Google Gemini API key — **server-side only** |
| `GEMINI_MODEL` | Gemini model name, default `gemini-2.5-flash` |
| `GEMINI_TEMPERATURE`, `GEMINI_MAX_OUTPUT_TOKENS` | Generation settings |
| `GEMINI_TIMEOUT_SECONDS`, `GEMINI_EMBEDDING_MODEL` | Gemini request timeout and retrieval embedding model |
| `RAG_*`, `AI_*_WINDOW_*` | Knowledge chunking, retrieval, upload, and rate-limit settings |
| `DEFAULT_BUSINESS_ID` | Tenant used by the public website (JVTEL = `1`) |

> Never commit `.env`. It is already listed in `.gitignore`.

## User roles

| Role | Can access |
|------|-----------|
| Owner | Everything, including settings and user management |
| Manager | Daily operations, approvals and reports |
| Cashier | POS, receipts, returns and customer lookup (no cost/profit) |
| Technician | Repair tickets, parts inventory and warranty claims |
| Bookkeeper | Accounting and financial reports |

Roles are enforced on the server in every API endpoint, and the AI assistant only sees data the signed-in user's role allows.

## Roadmap

| Phase | Scope | Status |
|-------|-------|--------|
| 1 — MVP | Public website (all pages), catalog, basic inventory, POS, receipts, dashboard, basic settings, light/dark mode, public FAQ chatbot | 🚧 In progress |
| 2 | Repairs & tracker, warranty, customers, purchasing, roles & audit log, staff AI assistant | ⏳ Planned |
| AI — Dedicated architecture | CJ-only staff AI integration, safe drafting, configuration, evaluations, and reusable workspace | ⏳ Planned |
| 3 | Accounting, reconciliation, financial statements, full settings | ⏳ Planned |
| 4 | AI forecasting, multi-branch, offline POS (PWA), SMS notifications | ⏳ Planned |

## Git workflow

- `main` holds working code.
- Create a branch per feature: `feature/pos-checkout`, `fix/login-redirect`.
- Use clear commit messages: `feat:`, `fix:`, `docs:`, `chore:`, `style:`, `refactor:`.
- Open a pull request into `main` and have a teammate review it.

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [Supabase operations](docs/SUPABASE_OPERATIONS.md)
- [AI architecture](docs/AI_ARCHITECTURE.md)
- [AI implementation plan](docs/AI_IMPLEMENTATION_PLAN.md)
- [RAG architecture](docs/RAG_ARCHITECTURE.md)
- [Team tasks by phase](docs/tasks/README.md) — who does what, coding guide and git workflow
- [Project outline](docs/reference/Outline.docx)
- [Feature list](docs/reference/Feature%20List.docx)
- [Business verification report — JVTEL Enterprise](docs/reference/WEB%20DEV%20FINAL%20PROJECT.pdf)

## License

Developed as a Web Development final project for academic purposes. All JVTEL Enterprise names and business details belong to their owner.

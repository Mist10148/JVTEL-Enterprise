# MSMease — Team Tasks

This folder splits the whole project into **phases** and gives every team member their own list of tasks.
Read this page first, then open the phase you are working on.

| File | What is inside |
|------|----------------|
| [README.md](README.md) | Team, how tasks work, git workflow, definition of done (this page) |
| [CODING_GUIDE.md](CODING_GUIDE.md) | How we write code so everyone can read it |
| [phase-1.md](phase-1.md) | MVP: public website, catalog, POS, dashboard, FAQ chatbot |
| [phase-2.md](phase-2.md) | Repairs, warranty, customers, purchasing, roles & audit log, staff AI assistant |
| [phase-3.md](phase-3.md) | Accounting, reports, full settings |
| [phase-4.md](phase-4.md) | AI forecasting, PWA / offline POS, notifications, polish |

The requirement IDs in each task (like `PW-03` or `SL-01`) come from the [PRD](../PRD.md). Open the PRD when you want more detail about a feature.

---

## 1. The team

Write each person's real name in the **Name** column.

| Label | Name | Role | Main area |
|-------|------|------|-----------|
| **FS-AI** | | Fullstack + AI engineer | Gemini AI features (chatbot, staff assistant), helps connect frontend to backend, reviews PRs |
| **BE-1** | | Backend developer | Products, inventory, settings, dashboard, users & roles, repairs, accounting |
| **BE-2** | | Backend developer | Sales / POS, testimonials, inquiries, warranty, customers, purchasing, reports |
| **FE-1** | | Frontend developer | Public site layout and design, Home, About, Services, Contact, FAQ page |
| **FE-2** | | Frontend developer | Products page (search & filters), Testimonials, Warranty, Track, admin Inventory & Settings |
| **FE-3** | | Frontend developer | Admin layout, Login, Dashboard, POS and receipt, Repairs board |

### Who owns which files

Owning a file means you are the main person who writes it and fixes bugs in it. Others can still help, but ask the owner first.

| Owner | Files |
|-------|-------|
| FS-AI | `src/Gemini.php`, `public/api/ai/*`, `public/assets/js/chatbot.js`, `public/assets/css/chatbot.css`, `public/assets/js/admin/assistant.js` |
| BE-1 | `public/api/products.php`, `inventory.php`, `settings.php`, `dashboard.php`, `repairs.php`, `users.php`, `audit.php`, `accounting.php` |
| BE-2 | `public/api/sales.php`, `testimonials.php`, `inquiries.php`, `warranty.php`, `faqs.php`, `customers.php`, `purchasing.php`, `reports.php` |
| FE-1 | `public/assets/css/public.css`, `public/assets/js/nav.js`, `index.html`, `about.html`, `services.html`, `contact.html`, `faq.html`, `admin/website.html` and their scripts |
| FE-2 | `products.html`, `testimonials.html`, `warranty.html`, `track.html`, `admin/inventory.html`, `admin/settings.html`, `assets/js/pages/product-card.js` and their scripts |
| FE-3 | `public/assets/css/admin.css`, `assets/js/admin/layout.js`, `admin/login.html`, `admin/dashboard.html`, `admin/pos.html`, `admin/receipt.html`, `admin/repairs.html` and their scripts |

### Shared starter code (already done — use it, don't rewrite it)

These files are already written so everyone can start right away. If you think one needs a change, open a small PR and tell the team.

| File | What it gives you |
|------|-------------------|
| `src/bootstrap.php` | Loads `.env`, starts the session, includes all helpers. Every API file requires it. Also has `businessId()`. |
| `src/Env.php` | `env('KEY', 'default')` to read `.env` values |
| `src/Database.php` | `Database::connect()` returns a PDO connection |
| `src/Response.php` | `Response::ok($data)`, `Response::error('message', 400)`, `Response::readJson()`, `Response::allowMethods(['GET'])` |
| `src/Auth.php` | `Auth::requireLogin()`, `Auth::requireRole(['owner'])`, `Auth::checkCsrf()`, `Auth::user()` |
| `public/api/auth/*.php` | Working login, logout and "who am I" endpoints. **Use these as the example of how an endpoint looks.** |
| `public/assets/js/api.js` | `apiGet`, `apiPost`, `apiPut`, `apiDelete`, `requireUser()` |
| `public/assets/js/theme.js` | Light/dark mode. Any button with `data-theme-toggle` works automatically. |
| `public/assets/css/base.css` | Colors (light + dark), buttons, forms, cards, tables, grid |

---

## 2. Phase timeline

Dates are a suggestion. Adjust them in a team meeting and write the agreed dates here.

| Phase | Goal | Suggested length | Must be done before |
|-------|------|------------------|---------------------|
| **Phase 1 — MVP** | Everything the final project requires | 3 weeks | Final project checking |
| **Phase 2** | JVTEL-specific features (repairs, warranty, purchasing, staff AI) | 2–3 weeks | Pilot demo with JVTEL |
| **Phase 3** | Accounting and reports | 2 weeks | — |
| **Phase 4** | Extras and polish | Optional | — |

**Finish Phase 1 completely before starting Phase 2.** A working small app is better than a half-working big one.

### Who waits for whom

Frontend and backend can work at the same time. Frontend devs: while an API is not ready, use **fake data** (a JavaScript array at the top of your file) that has the same shape as the API response written in the task. When the API is ready, swap the fake data for `apiGet(...)`.

```
Week 1   BE-1 products.php + settings.php ──┐     FE-1 public layout + design ──┐
         BE-2 sales.php (start)             │     FE-3 admin layout + login     │
         FS-AI Gemini.php + chatbot.php     │     FE-2 products page (fake data)│
Week 2   BE-1 inventory.php + dashboard.php ├──▶  FE-2 connects products page   │
         BE-2 sales.php (finish) + others   │     FE-3 POS (needs sales.php)    │
Week 3   bug fixing, testing on phones ─────┘     FS-AI chatbot widget on pages ┘
```

---

## 3. How to read a task

Every task looks like this:

> ### P1-BE1-02 · Products API
> **PRD:** PW-03, PW-09, IN-04 · **Files:** `public/api/products.php` · **Depends on:** P1-BE1-01
>
> **Steps**
> - [ ] Step one…
> - [ ] Step two…
>
> **Done when:** a clear thing anyone can check.

- **ID** — `P1` = Phase 1, `BE1` = BE-1's task, `02` = their 2nd task. Use the ID in your branch name and PR title.
- **PRD** — which requirements this task covers.
- **Files** — the files you will create or change.
- **Depends on** — tasks that should be finished first (or use fake data until they are).
- **Steps** — tick each box (`[x]`) in your PR description as you finish it.
- **Done when** — the task is only finished when all of these are true.

---

## 4. Git workflow

1. Get the newest code first:
   ```bash
   git checkout main
   git pull
   ```
2. Make a branch for **one task**. Use your label and a short name:
   ```bash
   git checkout -b feature/be1-products-api
   ```
   Other prefixes: `fix/` for bug fixes, `style/` for CSS-only changes, `docs/` for docs.
3. Commit small and often. One commit = one small step that works.
   ```bash
   git add public/api/products.php
   git commit -m "feat(products): list published products for public site"
   ```
   Commit message prefixes:
   | Prefix | Use for |
   |--------|---------|
   | `feat:` | new feature |
   | `fix:` | bug fix |
   | `style:` | CSS / formatting only |
   | `refactor:` | cleaning code without changing behavior |
   | `docs:` | documentation |
   | `chore:` | setup, config, other |
4. Push and open a Pull Request into `main`:
   ```bash
   git push -u origin feature/be1-products-api
   ```
   PR title: `P1-BE1-02 Products API`. Paste the task's checklist into the PR description.
5. **At least one teammate reviews** before merging. FS-AI reviews anything that connects frontend and backend.
6. After merging, delete your branch and pull `main` again.

**Never commit `.env`**, API keys, or passwords.

If you get a merge conflict and don't know how to fix it, ask in the group chat — don't force push.

---

## 5. Definition of Done

A task is done when **all** of these are true:

- [ ] Everything in the task's **Done when** section works.
- [ ] Code follows the [Coding Guide](CODING_GUIDE.md).
- [ ] It works in **both light and dark mode** (frontend).
- [ ] It works on a **360px wide phone screen** (Chrome DevTools → device toolbar).
- [ ] No errors in the browser console or PHP error log.
- [ ] API endpoints check the user's role (backend).
- [ ] The PR was reviewed and merged into `main`.

---

## 6. Running the project locally

Full steps are in the main [README](../../README.md#getting-started). Short version:

```bash
cp .env.example .env          # then fill in DB and Gemini values
php -S localhost:8000 -t public
```

- Public site: <http://localhost:8000>
- Admin login: <http://localhost:8000/admin/login.html> (`owner@jvtel.local` / `ChangeMe123!`)

### Testing an API without a frontend

You can test GET endpoints by opening them in the browser, e.g. <http://localhost:8000/api/products.php>.
For POST, use the browser console on any page of the site:

```js
const res = await fetch('/api/auth/login.php', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'owner@jvtel.local', password: 'ChangeMe123!' }),
});
console.log(await res.json());
```

---

## 7. Getting help

- Stuck for more than **30 minutes**? Ask in the group chat. Share what you tried and the error message.
- Not sure what a feature should do? Check the [PRD](../PRD.md) first, then ask FS-AI or the person who owns that area.
- Found a bug in someone else's file? Tell the owner instead of fixing it silently.

# Phase 1 — MVP

**Goal:** launch the public website and a working ERP core: catalog, inventory, POS, receipts, dashboard, settings, light/dark mode, and the public FAQ chatbot.

**Finish line:** the Phase 1 requirements in the [PRD](../PRD.md) work end-to-end on desktop and phone.

| Developer | Main Phase 1 work |
|---|---|
| CJ — Lead / AI | Gemini setup, public chatbot, integration review, testing |
| UX/UI Designer | MVP design direction and screen flows |
| Frontend Lead | Shared public/admin UI and final polish |
| Full-stack Dev 1 | Public pages and customer inquiries |
| Full-stack Dev 2 | Products, inventory, POS, receipts, sales |
| Full-stack Dev 3 | Login, admin shell, dashboard, settings |

## CJ — Lead / AI

**What you own:** the public AI chatbot and the connections between modules.

**Pages/screens:** the floating chatbot on all public pages.

**Features/modules:** Gemini setup, FAQ/product/warranty-aware chatbot answers, safe handoff to Contact or Messenger, integration review, and final MVP testing. The chatbot must never reveal internal stock counts, costs, or staff data.
**PRD:** AI-01 to AI-05.

**Finish when:** visitors can ask approved public questions, get useful answers or a clear handoff, and the feature works on every public page.

**Help after your own tasks are done:** review API-to-screen connections and help resolve integration bugs.

## UX/UI Designer

**What you own:** the MVP user experience and visual rules.

**Pages/screens:** public website, login, dashboard, inventory, POS, receipt, and settings flows.

**Features/modules:** mobile-first wireframes, navigation flow, color/type/spacing rules, component examples, and a screen review checklist for light/dark mode.

**Finish when:** each MVP screen has an approved layout and states for normal, empty, loading, and error situations.

**Help after your own tasks are done:** review implemented screens and list the highest-priority usability fixes.

## Frontend Lead

**What you own:** shared frontend behavior and final visual consistency.

**Pages/screens:** public and admin navigation, shared layouts, forms, cards, tables, and dialogs.

**Features/modules:** responsive layout patterns, light/dark mode behavior, reusable UI patterns, and visual polish for the screens built by full-stack developers.

**Finish when:** common UI looks and behaves consistently, including on a 360px-wide phone screen.

**Help after your own tasks are done:** pair with feature owners to apply the approved final design.

## Full-stack Dev 1 — Public website

**What you own:** customer-facing website content and communication.

**Pages/screens:** Home, About, Services, Contact, FAQ, Testimonials, and the admin Website/content area.

**Features/modules:** featured content, services information, contact inquiries, FAQ display/search, testimonial submission and approval support, and public product-browsing support.
**PRD:** PW-01, PW-02, PW-04 to PW-08, PW-10.

**Finish when:** every assigned public page works with real data where needed, visitors can send an inquiry, and approved testimonials/FAQs display correctly.

**Help after your own tasks are done:** support final public-site polish with the Frontend Lead.

## Full-stack Dev 2 — Sales and inventory

**What you own:** products, stock, checkout, receipts, and sales history.

**Pages/screens:** Products catalog, product management, Inventory, POS, Receipt/invoice, and sales history.

**Features/modules:** product catalog data, search/filter support, stock levels and low-stock alerts, product variants, POS cart, split payments, printable receipts, and sales records.
**PRD:** PW-03, PW-09, SL-01 to SL-03, SL-06, IN-01 to IN-04.

**Finish when:** staff can sell in-stock products, inventory updates correctly, and a customer receipt can be viewed or printed.

**Help after your own tasks are done:** help apply shared POS/inventory UI polish.

## Full-stack Dev 3 — Admin core

**What you own:** access to the ERP and business overview/settings.

**Pages/screens:** Login, admin navigation, Dashboard, and Settings.

**Features/modules:** staff login, role-aware admin access, dashboard sales/stock widgets, business profile, payment-method settings, and shared admin usability support.
**PRD:** DB-01 to DB-04, US-01, US-02, ST-01 to ST-03.

**Finish when:** staff can sign in, see only allowed areas, use the dashboard, and the owner can update basic business settings.

**Help after your own tasks are done:** help the Frontend Lead make the admin screens consistent and phone-friendly.

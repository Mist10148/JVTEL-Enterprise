# School prototype: features and pages

This is the scope of the `school-prototype` branch. Status below reflects the code, not a guarantee of a completed live deployment. Requirements are in the [PRD](PRD.md) and the team checklist is [prototype-tasks.md](tasks/prototype-tasks.md).

## Public website

| Page | Features |
|---|---|
| Home | Store introduction, featured products, service information, featured approved reviews, hours |
| About | History, mission, vision, brands, products and services, location |
| Products | Live published catalog, search, filters (brand, category, condition, price, availability), sorting, pagination, and customer-facing availability |
| Services | Services, repair starting-price list and how the repair process works |
| Contact | Phone, email, address, map and configured social links. The inquiry form opens the visitor's email app; nothing is stored on the server. |
| Testimonials | Reviews approved in the database (with Facebook/Google source), read-only |
| FAQ | Searchable questions by topic and inline public chat with suggested questions |
| Warranty | Warranty policy by product type, brand service centers, claim requirements, and lookup by IMEI/serial or receipt number |

Shared features: navigation, light/dark theme and the public chatbot. Both chatbots use one simple keyword RAG with Gemini; see [How the chatbot works](AI_ARCHITECTURE.md).

### Loading and feedback

Public links open the destination directly. Its static content is available immediately. Sections waiting for data show wireframes, then replace them with results or an empty or error message. Catalog filters have their own retry action. An invalid price range explains which values to correct. A completed sale opens its receipt with a confirmation.

The chat launcher opens the conversation and focuses the composer. Sending shows a pending status. A failed question stays in the conversation with a retry button, and rate limiting explains the wait. Escape closes a floating panel and returns focus to its launcher. FAQ uses the same conversation inline.

## Staff pages

| Page | Features |
|---|---|
| Login | Staff sign-in, password visibility toggle, Caps Lock warning, sign-out, automatic sign-out after inactivity, and theme control |
| Dashboard | Today's completed sales, low-stock and out-of-stock counts, and products needing attention |
| POS | Product search, cart, discounts, payment methods, checkout and optional IMEI or serial capture for covered devices |
| Receipt | Printable sale receipt |
| Inventory | Product management, stock levels, adjustments and movement history |
| Customers | Customer records, purchase and warranty history |
| Warranty | Warranty records and claims (no claims on expired warranties; technicians update only their own repairs' claims) |
| Staff directory | Owner-only, read-only list of staff records and their assigned roles |
| Settings | Owner-only business profile, contact links, and checkout settings |
| Staff assistant | Floating chat on admin pages that answers from shop data (stock counts; today's sales for owners and managers) |

The staff sidebar stays visible when its links load another workspace page. Wireframes mark loading content. Staff access is checked on the server for every request using the default role permissions. The Staff directory is read-only and owner-only. Creating accounts, changing roles or status, and resetting passwords are deferred to a future implementation. Important actions (sales, stock adjustments, price, customer and warranty changes) are recorded in the `audit_log` table.

## Suggested further reductions

For the shortest class project, demonstrate one complete flow: publish a product, find it on the public catalog, sell it in POS, and see stock decrease and the receipt. Keep authentication and basic role checks.

1. Defer warranty claims and lookup, then customer profiles if customer tracking is not required for the demonstration.
2. Staff account management is deferred; the current prototype keeps a read-only staff directory and backend access checks.
3. Simplify POS to one payment per sale and a single tax setting if split payments are not a grading requirement.

The staff account-management reduction is part of the current prototype scope. Deferring warranty/customer features or simplifying split payments remain optional reductions.

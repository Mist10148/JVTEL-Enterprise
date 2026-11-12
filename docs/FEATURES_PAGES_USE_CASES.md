# School prototype: features and pages

This is the scope of the `school-prototype` branch. Status below reflects the code, not a guarantee of a completed live deployment. Requirements are in the [PRD](PRD.md) and the team checklist is [prototype-tasks.md](tasks/prototype-tasks.md).

## Public website

| Page | Features |
|---|---|
| Home | Store introduction, featured products, service information, approved reviews, hours |
| About | History, mission, vision, brands, products and services, location |
| Products | Published catalog, search and filters, availability (gadgets only have a stock count) |
| Services | Services, repair starting-price list and how the repair process works |
| Contact | Phone, email, address, map and configured social links |
| Testimonials | Approved reviews, read-only |
| FAQ | Questions and public chatbot entry |
| Warranty | Warranty policy by product type, brand service centers, claim requirements and lookup |

Shared features: navigation, light/dark theme and the public chatbot. Both chatbots use one simple keyword RAG with Gemini; see [How the chatbot works](AI_ARCHITECTURE.md).

## Staff pages

| Page | Features |
|---|---|
| Login | Staff sign-in and sign-out |
| Dashboard | Today's completed sales and low-stock items |
| POS | Product search, cart, discounts, payment methods and checkout |
| Receipt | Printable sale receipt |
| Inventory | Product management, stock levels, adjustments and movement history |
| Customers | Customer records, purchase and warranty history |
| Warranty | Warranty records and claims |
| Staff | Staff account management |
| Settings | Business profile and checkout settings |
| Staff assistant | Floating chat on admin pages that answers from shop data (stock counts; today's sales for owners and managers) |

Staff access is checked on the server for every request using the default role permissions. Important actions (sales, stock adjustments, price, customer, warranty, settings and staff changes) are recorded in the `audit_log` table.

## Suggested further reductions

For the shortest class project, demonstrate one complete flow: publish a product, find it on the public catalog, sell it in POS, and see stock decrease and the receipt. Keep authentication and basic role checks.

1. Defer warranty claims and lookup, then customer profiles if customer tracking is not required for the demonstration.
2. Defer staff account management if a small set of seeded accounts is enough; retain the backend access checks.
3. Simplify POS to one payment per sale and a single tax setting if split payments are not a grading requirement.

These are recommendations only; they have not been removed.

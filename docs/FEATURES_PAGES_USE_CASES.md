# School prototype: features and pages

This is the scope for the `school-prototype` branch. The original PRD and phase plans describe the larger commission and are not the prototype backlog. Status below reflects the code, not a guarantee of a completed live deployment.

## Public website

| Page | Features |
|---|---|
| Home | Store introduction, featured products, service information, approved reviews, hours |
| About | Shop story and location |
| Products | Published catalog, search and filters, availability |
| Services | Information about repair services (no repair tracking or management) |
| Contact | Phone, email, address, map and configured social links |
| Testimonials | Approved reviews, read-only |
| FAQ | Questions and public chatbot entry |
| Warranty | Coverage information and lookup |

Shared features: navigation, light/dark theme and public chatbot. Contact and review submission forms are removed because staff have no inbox to manage submissions.

## Staff pages

| Page | Features |
|---|---|
| Login | Staff sign-in and sign-out |
| Dashboard | Today's completed sales and low-stock items |
| POS | Product search, cart, discounts, payment methods and checkout |
| Receipt | Printable sale receipt |
| Sales history | Search and view past sales |
| Daily cash summary | Owner/manager daily sales and expected cash |
| Inventory | Product management, stock levels, adjustments and movement history |
| Customers | Customer records, purchase and warranty history |
| Warranty | Warranty records and claims |
| Staff | Staff account management |
| Settings | Business profile, checkout and AI settings |
| Audit log | Review recorded actions |
| AI assistant | Staff assistant and knowledge management |

Staff access continues to be checked on the server using existing role permissions. The permission editor is removed; this is not a removal of authentication or authorization. Data and schema from the original application are retained, including legacy repair and finance records. Sales no longer create accounting journal entries on this branch.

## Removed from the prototype

Website inbox and submissions, void/return review, repair management and public tracker, custom staff permission editor, accounting and reconciliation, and reports/export pages. These remain in the original project history, not the prototype interface or their former API endpoints.

## Suggested further reductions

For the shortest class project, demonstrate one complete flow: publish a product, find it on the public catalog, sell it in POS, and see stock decrease and the receipt. Keep authentication and basic role checks.

1. Defer both AI assistants and knowledge management: they require API credentials, retrieval setup and extra testing.
2. Defer warranty claims and lookup, then customer profiles if customer tracking is not required for the demonstration.
3. Defer staff account management and the audit viewer if a small set of seeded accounts is enough; retain the backend access checks.
4. Simplify POS to one payment per sale and a single tax setting if split payments are not a grading requirement.
5. Keep the dashboard to sales and low stock, and defer the separate daily cash summary if it is not required.

These are recommendations only; they have not been removed. Purchasing, forecasting and other features described in the original plans are planned work, not completed prototype pages.

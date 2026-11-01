# MSMease Features Pages and Use Cases Guide

This guide explains MSMease in simple language. It is for beginner developers who need to understand what the system does before working on a feature.

MSMease has two connected parts:

1. A **public website** for customers and visitors.
2. An **internal ERP** for the business owner and employees.

Both parts use the same data. For example, when staff add or update a product in inventory, they can publish it to the public Products page. This avoids entering the same product twice.

## 1. Project status and phases

Phase 1 is the MVP, or first usable version. Later phases add more business tools after the core website, inventory, and POS work correctly.

| Phase | Main goal |
|---|---|
| **Phase 1 — MVP** | Public website, products, inventory, POS, receipts, dashboard, settings, and public AI chatbot |
| **Phase 2 — Operations** | Repairs, warranties, customers, purchasing, returns, audit log, and staff AI assistant |
| **Phase 3 — Finance and controls** | Accounting, financial reports, stock count, reconciliation, permissions, and module controls |
| **Phase 4 — Optional polish** | Forecasting, notifications, loyalty, multi-branch, offline POS, accessibility, performance, and deployment |

When a feature below belongs to a later phase, it is planned work. Do not assume it is already available in the current MVP.

## 2. Users and access

| User type | What they use |
|---|---|
| **Customer or visitor** | Public website, product catalog, contact form, repair tracker, warranty checker, public chatbot |
| **Employee** | ERP screens allowed by their job role, such as POS, repairs, inventory, or reports |
| **Admin / owner** | All ERP modules, staff access, business settings, financial controls, and audit records |

“Admin” in this guide means the owner or lead administrator. Other staff roles are Manager, Cashier, Technician, and Bookkeeper. They are employees, but they should see only the data and actions required for their work.

## 3. Features and modules

### 3.1 Public website

**Purpose:** give customers an official place to learn about the store and its services.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Store information | Shows the shop story, location, contact details, hours, and services | Customers | 1 |
| Product catalog | Shows published products with photos, prices, and in-stock status | Customers | 1 |
| Product search and filters | Lets visitors search by keyword and filter by brand, category, price, or availability | Customers | 1 |
| Testimonials | Shows approved customer reviews; visitors can submit a review for approval | Customers, admin | 1 |
| FAQ and inquiry | Shows common questions and lets visitors contact the shop | Customers | 1 |
| Public chatbot | Answers only using approved FAQ, product, and warranty information | Customers | 1 |
| Repair tracker | Lets a customer check repair progress with a job number | Customers | 2 |
| Warranty checker | Lets a customer check coverage using an IMEI or receipt number | Customers | 2 |
| Light/dark mode | Lets visitors choose a comfortable color theme | Customers | 1 |

### 3.2 Sales and POS

**Purpose:** help staff record a sale correctly and give the customer a receipt.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| POS checkout | Adds products to a cart, calculates totals, and completes a sale | Cashier, manager, owner | 1 |
| Item search and barcode scan | Finds products quickly during checkout | Cashier | 1–2 |
| Split payments | Uses more than one payment method in one sale | Cashier | 1 |
| Receipts and invoices | Creates numbered, printable sale records | Cashier, customer | 1 |
| Sales history | Lets authorized staff find previous transactions | Cashier, manager, owner | 1 |
| Returns and refunds | Reverses or corrects a completed sale and adjusts stock | Cashier, manager, owner | 2 |
| Quotations | Prepares a price quote that can later become an invoice | Staff, manager | 2 |
| Discount approval | Requires manager approval for large discounts | Manager, cashier | 2 |
| End-of-day closing | Compares counted cash with expected cash and records the result | Cashier, manager, owner | 2 |

### 3.3 Inventory

**Purpose:** keep stock quantities accurate for retail items and repair parts.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Product management | Creates and updates products, prices, categories, variants, and photos | Manager, owner | 1 |
| Real-time stock | Updates stock after sales, receipts, returns, repairs, and adjustments | Staff | 1 |
| Low-stock alerts | Flags products at or below their reorder point | Manager, owner | 1 |
| Publish to website | Controls whether a product appears in the public catalog | Manager, owner | 1 |
| Barcode/QR scan | Finds or processes an item using a phone camera or scanner | Staff | 2 |
| Serial/IMEI tracking | Tracks individual devices for sales, warranty, and repair history | Staff | 2 |
| Parts inventory | Separates repair parts, such as screens and batteries, from retail stock | Technician, manager | 2 |
| Stock count | Records physical counts and shows stock differences | Staff, manager | 3 |
| Branch transfer | Moves stock between business locations | Manager, owner | 4 |
| Batch/expiry tracking | Optional tracking for businesses that need expiry dates | Manager, owner | 4 |

### 3.4 Repairs and service management

**Purpose:** manage a device from repair intake through release to the customer.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Repair intake | Records customer, device, IMEI, issue, condition photos, and accessories | Cashier, technician | 2 |
| Repair status workflow | Tracks Received, Diagnosing, Waiting for Parts, Repairing, Ready, and Released | Technician, manager | 2 |
| Technician assignment | Assigns a repair to a technician and shows workload | Manager, technician | 2 |
| Estimate and approval | Records the estimated cost and customer approval before work begins | Technician, manager | 2 |
| Parts and labor | Deducts used parts and adds labor to the final charge | Technician | 2 |
| Repair warranty | Starts repair warranty when the device is released | Staff | 2 |
| Ready notification | Sends SMS or email when a repair is ready for pickup | Staff, customer | 4 |
| Smart repair quote | Suggests a price range from similar past repair jobs | Technician | 4 |

### 3.5 Purchasing and suppliers

**Purpose:** control how the business orders and receives stock.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Supplier list | Stores supplier contacts and payment terms | Manager, owner | 2 |
| Purchase requests | Lets staff request items and managers approve them | Staff, manager | 2 |
| Purchase orders | Creates an official order for a supplier | Manager, owner | 2 |
| Goods receipt | Records delivered items; stock increases only after receipt | Staff, manager | 2 |
| Supplier price history | Shows past prices for a product from each supplier | Manager, owner | 3 |
| Suggested reorders | Uses low-stock items to suggest a new purchase order | Manager, owner | 3 |
| Supplier returns | Records goods returned to a supplier and related credits | Manager, owner | 3 |

### 3.6 Accounting and finance

**Purpose:** turn sales, purchases, repairs, and expenses into usable financial records.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Automatic journal entries | Records accounting entries when a sale, purchase, expense, refund, or repair happens | Bookkeeper, owner | 3 |
| Chart of accounts | Lists financial accounts such as cash, sales, inventory, and expenses | Bookkeeper, owner | 3 |
| General ledger | Shows entries and running balances for one account | Bookkeeper, owner | 3 |
| Expenses | Records business costs and attaches receipt photos | Bookkeeper, manager, owner | 3 |
| Accounts receivable/payable | Tracks money customers owe and money owed to suppliers | Bookkeeper, owner | 3 |
| Financial statements | Shows income statement, balance sheet, and cash flow | Bookkeeper, owner | 3 |
| Tax summary | Summarizes VAT or percentage tax; it is not a replacement for an accountant | Bookkeeper, owner | 3 |
| Reconciliation | Matches bank or e-wallet CSV statements to system payments | Bookkeeper, owner | 3 |

### 3.7 Dashboard and reports

**Purpose:** help authorized users understand business performance quickly.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Daily dashboard | Shows today's sales, transaction count, best sellers, and low-stock items | Manager, owner | 1 |
| Profit view | Shows profit by product or category; never show this to cashiers | Manager, owner | 2 |
| Repair board summary | Shows open, overdue, and ready repairs | Manager, owner | 2 |
| Reports | Shows sales, payment methods, stock, profit, staff performance, and cash-flow reports | Authorized staff | 3 |
| Export and print | Exports reports to CSV/PDF or uses a print-friendly view | Authorized staff | 3 |
| Natural-language reports | Lets authorized users ask for a report in plain language | Manager, owner | 3 |
| Reorder forecast | Estimates which products may run out soon | Manager, owner | 4 |
| Anomaly alerts | Flags unusual voids, discounts, stock changes, or cash differences | Owner | 4 |

### 3.8 Customers and warranty

**Purpose:** keep customer service history in one place.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Customer profile | Stores contact details, purchases, repairs, and warranties | Staff | 2 |
| Notes and tags | Stores internal customer notes and labels such as VIP | Staff | 3 |
| Warranty record | Creates coverage from a sale or released repair, linked to IMEI/serial when available | Staff | 2 |
| Warranty claim | Records a claim and links it to a repair ticket | Technician, manager | 2 |
| Loyalty points | Lets repeat customers earn and redeem points | Customer, staff | 4 |

### 3.9 Users, roles, audit, and settings

**Purpose:** keep the system safe and adaptable for the business.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Secure sign-in | Lets each employee sign in with their own account | Employees | 1 |
| Role access | Limits pages and actions by Owner, Manager, Cashier, Technician, or Bookkeeper role | Admin, employees | 1 |
| Audit log | Records important changes such as price changes, voided sales, and stock adjustments | Admin, manager | 2 |
| Password reset | Lets the owner reset a staff account password | Admin | 2 |
| Custom permissions | Lets the owner fine-tune what each role may do | Admin | 3 |
| Business settings | Stores name, logo, brand, address, contacts, hours, payments, and tax settings | Admin | 1–3 |
| Module switches | Lets the owner turn optional modules on or off | Admin | 3 |
| Content editor | Lets staff update public website text, FAQs, services, and testimonials | Admin, manager | 2 |
| Notification settings | Controls which events send SMS/email messages | Admin | 4 |

### 3.10 AI features

**Purpose:** make common questions and drafting tasks faster without exposing protected data.

| Feature | What it does | Main users | Phase |
|---|---|---|---|
| Public FAQ chatbot | Answers from approved public content only and hands off when it cannot answer | Customers | 1 |
| Staff assistant | Explains how to use the ERP and looks up role-allowed data | Employees | 2 |
| Draft helper | Drafts customer messages, quotes, supplier emails, and product descriptions | Employees | 2 |
| Confirmed actions | Prepares actions such as a quote or PO; the staff member must confirm before it runs | Employees | 2 |
| Role-aware access | Stops AI from showing data that the signed-in user cannot normally view | All staff | 2 |

## 4. Pages and screens

### 4.1 Public pages

| Page/screen | Purpose | Main user | Related modules |
|---|---|---|---|
| Home | Introduces the store, featured products, services, hours, and calls to action | Visitor | Public website |
| About | Shows the shop story, team, location, and map | Visitor | Public website |
| Products | Shows the live published product catalog | Visitor | Public website, inventory |
| Services | Explains repair categories, starting prices, and turnaround times | Visitor | Public website, repairs |
| Contact | Shows contact options and accepts inquiries | Visitor | Public website |
| Testimonials | Shows approved reviews and accepts review submissions | Visitor | Public website |
| Warranty and Guarantee | Explains coverage, duration, and conditions | Visitor | Warranty |
| FAQ | Shows searchable common questions and chatbot access | Visitor | Public website, AI |
| Repair Tracker | Shows safe repair progress using a job number | Customer | Repairs |
| Warranty Checker | Shows safe warranty coverage using IMEI or receipt number | Customer | Warranty |
| Floating public chatbot | Helps with approved public questions on public pages | Visitor | AI |

### 4.2 Employee and admin screens

| Screen | Purpose | Main user | Related modules |
|---|---|---|---|
| Login | Authenticates staff and starts a role-limited session | Employee | Users/access |
| Dashboard | Shows the most important daily business information | Manager, owner | Dashboard |
| POS | Finds products, takes payment, and completes a sale | Cashier | Sales, inventory |
| Receipt/invoice | Shows and prints a completed transaction | Cashier, customer | Sales |
| Sales history | Finds past sales and receipts | Cashier, manager, owner | Sales |
| Inventory | Views stock, low-stock items, movements, and adjustments | Staff | Inventory |
| Product editor | Creates/updates products, prices, variants, and website publishing | Manager, owner | Inventory |
| Customers | Searches customers and opens their profile/history | Staff | Customers |
| Repairs Board | Lists repair jobs by status and technician | Technician, manager | Repairs |
| Repair Intake | Creates a repair job and records device condition | Cashier, technician | Repairs |
| Repair Job / Job Slip | Updates repair status, estimate, parts, labor, and release details | Technician, manager | Repairs |
| Warranty Claims | Records and follows up warranty claims | Technician, manager | Warranty |
| Suppliers | Manages supplier records | Manager, owner | Purchasing |
| Purchase Requests | Creates and approves requests to buy stock | Staff, manager | Purchasing |
| Purchase Orders | Prepares orders for suppliers | Manager, owner | Purchasing |
| Goods Receipt | Records delivered goods and adds them to stock | Staff, manager | Purchasing, inventory |
| Quotations | Prepares customer price quotes | Staff, manager | Sales |
| End-of-Day Closing | Counts cash and compares it with expected sales | Cashier, manager | Sales |
| Audit Log | Shows who changed important business records | Admin, manager | Users/audit |
| Users | Creates, updates, deactivates, and resets staff accounts | Admin | Users/access |
| Expenses | Records business expenses and receipt photos | Bookkeeper, manager, owner | Accounting |
| Stock Count | Records physical counts and confirms stock differences | Staff, manager | Inventory |
| Reconciliation | Matches system payments to bank/e-wallet statements | Bookkeeper, owner | Accounting |
| Chart of Accounts | Maintains the list of accounting accounts | Bookkeeper, owner | Accounting |
| Ledger | Shows journal entries and running account balances | Bookkeeper, owner | Accounting |
| Financial Statements | Shows income statement, balance sheet, cash flow, tax, and aging | Bookkeeper, owner | Accounting |
| Reports | Shows business reports with filters and exports | Authorized staff | Dashboard/reports |
| Settings | Manages business details, payments, tax, appearance, modules, and AI settings | Admin | Settings |
| Permissions | Lets the owner fine-tune role access | Admin | Users/access |
| Website Content | Edits public text, FAQs, services, inquiries, and testimonials | Admin, manager | Public website |
| Staff assistant | Provides role-limited help, lookup, drafting, and report support | Employee | AI |

## 5. Use cases

Use cases describe a normal real-life path through the system. They are useful when deciding what the screen should show, what the API must return, and what should happen when something fails.

### 5.1 Customer and visitor use cases

#### Browse and ask about a product

1. A visitor opens the Home or Products page.
2. They search for a product name or filter by brand, category, price, or availability.
3. They open a product and check its price and stock status.
4. If they need help, they use the public chatbot or Contact page.
5. The chatbot answers only from approved public information. If it cannot answer, it directs the visitor to Messenger or the contact form.

#### Send an inquiry

1. A visitor opens Contact or FAQ.
2. They enter their name, contact details, and question.
3. The system saves the inquiry for authorized staff.
4. Staff review the inquiry in the admin Website/content area and mark it as replied or closed.

#### Track a repair

1. A customer receives a repair job number during intake.
2. They open the Repair Tracker and enter that number.
3. The tracker shows the safe public status and expected date.
4. It must not show internal notes, price/cost details, other customer information, or staff-only repair details.

#### Check a warranty

1. A customer opens the Warranty Checker.
2. They enter an IMEI or receipt number.
3. The system shows whether coverage exists, the dates, and basic coverage status.
4. If the customer needs a claim, staff create and manage the claim inside the ERP.

### 5.2 Employee use cases

#### Sign in and use allowed tools

1. An employee opens the Login screen and signs in.
2. The system checks the employee account and role.
3. The sidebar and available actions show only what that role can use.
4. If a role has no permission for a page or API action, access is blocked on both the screen and server.

#### Process a sale

1. A cashier opens POS.
2. They search for or scan products and add them to the cart.
3. They attach an existing customer or create one if needed.
4. They apply allowed discounts and select one or more payment methods.
5. They complete the sale.
6. The system records the sale, reduces stock, creates a receipt, and updates allowed dashboard/report data.

#### Find a customer

1. An employee searches by customer name or phone number.
2. They open the profile.
3. They view only the information needed for their role, such as purchase history, repair history, and warranty records.
4. Authorized staff can add a customer or update contact details.

#### Check or receive stock

1. Staff open Inventory to check quantities or low-stock items.
2. For a delivery, authorized staff open Goods Receipt and choose the matching purchase order.
3. They enter the delivered quantities and confirm receipt.
4. Stock increases only after the receipt is confirmed.
5. The system records the movement so the business can trace why stock changed.

#### Manage a repair

1. A cashier or technician opens Repair Intake.
2. They record customer, device, issue, IMEI/serial, visible condition, accessories, and photos.
3. A technician is assigned and updates the job status as work progresses.
4. The technician records an estimate and customer approval before work begins when required.
5. Used parts reduce parts stock; labor is added to the final charge.
6. When the repair is released, the system starts the repair warranty and makes the public tracker show the new status.

#### Use the staff AI assistant

1. An employee opens the assistant inside the ERP.
2. They ask for how-to help, an allowed data lookup, or a draft message/quote.
3. The assistant uses only data the employee's role may access.
4. If the assistant prepares an action, such as a quote or purchase order, it shows the result first.
5. The employee must explicitly confirm before the system saves the action.

### 5.3 Admin and owner use cases

#### Manage staff access

1. The owner opens Users.
2. They create, edit, deactivate, or reset a staff account.
3. They assign a role such as Manager, Cashier, Technician, or Bookkeeper.
4. In Phase 3, they can adjust custom permissions and module access.
5. The system records important staff and permission changes in the audit log.

#### Manage products and settings

1. The owner opens Inventory or Settings.
2. They add or update product details, prices, reorder points, variants, and public publishing status.
3. They update business information, payment methods, tax/invoice settings, and approved website content.
4. Published products become available to the public catalog using the shared database.

#### Review business performance

1. The owner opens Dashboard or Reports.
2. They choose a date range and review sales, stock alerts, best sellers, repairs, payment totals, or performance data.
3. They export or print a report when needed.
4. The owner can use the staff assistant for approved natural-language report requests in Phase 3.

#### Review finance and controls

1. The owner or bookkeeper records expenses and reviews automatic journal entries.
2. They open financial statements, tax summaries, and receivable/payable aging reports.
3. They reconcile bank or e-wallet transactions against imported statements.
4. They check the audit log for unusual stock adjustments, voided sales, or permission changes.
5. In Phase 4, they can review anomaly alerts and reorder suggestions before making a decision.

## 6. Important rules for developers

- Do not expose cost, profit, internal notes, customer contact data, or staff-only details on public pages.
- Do not rely only on hiding a button. The API must also check the signed-in user's role/permission.
- Keep inventory changes traceable. Sales, returns, receiving, repairs, counts, and adjustments should create a reason for the stock change.
- AI can help, but it must use allowed data only and require confirmation before it changes data.
- Build screens for a 360px-wide phone as well as desktop, because shop staff may use phones or tablets.
- Ask the UX/UI Designer before changing a flow or visual pattern, and ask the Frontend Lead before changing shared UI code.

For deeper requirements, see the [Product Requirements Document](PRD.md) and the [phase task plan](tasks/README.md).

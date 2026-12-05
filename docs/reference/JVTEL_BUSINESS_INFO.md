# JVTEL Enterprise — business information

Source of truth for the shop content in MSMease. This file collects the client documents received on 2026-11-12 ("About the company" and "Information needed from JVTEL"). When JVTEL changes something, update this file first, then:
- the website pages
- `database/seed.sql`
- a new migration, for data already in Supabase

## Company

- **Who:** a locally owned gadget retail and repair business at Marymart Mall, Iloilo City.
- **History:** began operating in 2000 and was officially established in 2005.
- **Mission:** *To provide customers with affordable, quality, and reliable gadgets, electronic accessories, and repair services while delivering excellent customer service.*
- **Vision:** *To become a trusted and recognized gadget retail and repair business in Iloilo City, known for its quality products, reliable services, and customer satisfaction.* JVTEL also wants to modernize its operations with digital technology.
- **Online presence:** Facebook page at <https://www.facebook.com/cybercellphoneaccs>. The direct Messenger link used by the site is <https://m.me/cybercellphoneaccs>, using the same page handle.

**Problems this project addresses:**
- Inventory and sales are recorded manually, with handwritten records and spreadsheets.
- There is no integrated system for sales, stock and product information.
- Answering product inquiries on Facebook takes manual work.
- Customers want to browse, compare and check prices online.

## Products

| Line | Examples | Stock tracked in MSMease |
|---|---|---|
| Smartphones and gadgets | Brand-new and pre-owned phones from Apple, Samsung, Huawei, vivo, OPPO, realme, Xiaomi/Redmi, TECNO, Infinix, itel, Nubia, Honor and others | **Yes**: categories Smartphones and Tablets |
| Mobile accessories | Chargers, cables, earphones, phone cases, screen protectors | No |
| CCTV and security equipment | Cameras and related security products | No |
| Storage devices | USB flash drives, memory cards | No |
| Computer and gadget upgrades | Upgrade components | No |
| Other electronic products | Depending on stock | No |

JVTEL asked that inventory track only gadgets. Other products can still be sold in POS and shown on the website, but their stock isn't counted (`products.track_stock = false`).

## Services

- Gadget repair and troubleshooting, for hardware and software issues
- Device assessment and diagnosis
- Pre-owned iPhone repair assistance, for iPhones bought from JVTEL
- Customer support and product assistance, covering purchases, inquiries, specifications and warranty concerns

## Repair price list (starting prices, PHP)

| Repair | Description | Starts at |
|---|---|---|
| LCD/Screen Replacement | Replacement of cracked, damaged, or unresponsive phone screens. | 1,000 |
| Battery Replacement | Replacing batteries that drain quickly, overheat, or fail to hold a charge. | 900 |
| Charging Port Repair | Repairing loose, damaged, or malfunctioning charging ports. | 650 |
| Power Button Repair | Fixing unresponsive or damaged power buttons. | 350 |
| Speaker Repair | Resolving distorted, weak, or no sound from device speakers. | 650 |
| Microphone Repair | Fixing microphone problems affecting calls and audio recordings. | 650 |
| Camera Repair | Repairing or replacing malfunctioning front or rear cameras. | 600 |
| Water Damage Repair | Diagnosing and attempting to repair devices exposed to water or liquids. | 600 |
| Software Troubleshooting | Fixing system errors, software glitches, freezing, and boot loops. | 800 |
| Phone Reformatting / Factory Reset | Restoring devices to factory settings to resolve software-related issues. | 800 |
| Back Cover Replacement | Replacing cracked, broken, or damaged phone back panels. | 1,000 |
| Button and Flex Cable Repair | Repairing faulty volume buttons, side buttons, and internal connecting cables. | 350 |
| Motherboard Repair | Diagnosing and repairing internal circuit board and component issues. | 1,000 |
| Data Recovery Assistance | Attempting to retrieve inaccessible or lost files from malfunctioning devices. | 1,000 |

**Note:** All prices listed are starting prices. The final cost may vary depending on the extent of the damage, gadget model and brand, and the complexity of the repair. Additional charges may apply if replacement parts or extra services are required.

In the app, this list is the `repair_services` setting, added by migration 009. It's shown on the Services page and used by the chatbots.

## Warranty and policy

| Product | Coverage | Handled by | `warranty_days` in MSMease |
|---|---|---|---|
| Cases and tempered glass | No warranty | — | 0 |
| Other accessories | One week from purchase | JVTEL | 7 |
| Other products (non-gadgets) | One week from purchase; proof of purchase and inspection required | JVTEL | 7 |
| Brand-new gadgets | One-week replacement period (subject to inspection), plus a one-year manufacturer's warranty under the brand's policy | JVTEL for the replacement week; the brand's service center for the manufacturer warranty | 7 (the coverage text names the 1-year brand warranty) |
| Pre-owned gadgets | Two months from purchase | JVTEL | 60 |

### Brand service centers

| Brand | Service center |
|---|---|
| realme | Robinsons Jaro, 3rd Floor |
| Samsung | Muelle Loney Street, beside Grand Xing Hotel |
| Redmi & ZTE | Ryan's Tecno Hub, Marymart Mall, Iloilo City Proper |
| OPPO | Beside UPV and Doctors Iloilo |
| Infinix, TECNO & itel | Carl Care Service Center, Valeria Street, Iloilo City |
| Brand-new iPhone | iStore, Iloilo City |
| Pre-owned iPhone | JVTEL Enterprise |

*Service center locations and procedures may change. Customers should verify before visiting.*

### Claim requirements and reminders

- Present the original receipt or proof of purchase.
- Products may be subject to inspection. Provide product details and describe the issue.
- Warranty periods start on the purchase date.
- Physical damage, misuse and unauthorized repairs may void coverage.
- Manufacturer warranties follow the brand's policy. JVTEL reserves the right to assess claims under the applicable terms.

## Payments

Cash and GCash. The client's list has a third, blank entry, so ask JVTEL whether another method should be added.

## Branding

Main colors are blue, green and white. The logo and official store photos are still pending.

## Still needed from JVTEL

- Customer reviews and testimonials, with photos and permission to use them
- FAQ content in JVTEL's own words (the seeded FAQs are built from the information above)
- Inventory list: models, prices, stock counts and product photos
- Typical repair turnaround times
- VAT-registered or non-VAT
- Logo and official store photos
- Staff roles (who is owner, cashier, technician)
- Messenger and Facebook page links

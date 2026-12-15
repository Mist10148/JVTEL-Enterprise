# Tests

## Prototype regression checks

Use an isolated PostgreSQL database for checkout and settings writes. Restore the schema and seed data there and apply the migrations the prototype uses. See [Supabase operations](../docs/SUPABASE_OPERATIONS.md).

- Open `products.html` without a database connection. Confirm the snapshot date, product cards and bundled photos appear. Test keyword search, brand and category filters, price range, sorting, pagination and Clear all.
- Publish a tracked product with one unit and confirm it is in stock in `api/products.php?view=catalog`. Sell it with split Cash and GCash payments, then check the receipt, warranty and out-of-stock status in the API. A rejected checkout must leave its stock unchanged.
- Verify the catalog API marks a published untracked item as available in store. Check that the API and Products cards omit exact quantities and costs.
- Add a published FAQ and confirm it can be found by question or answer. Check offline FAQ and Services fallbacks. Verify both Contact call links and confirm owner-only Settings accepts valid social links, clears blank links, and preserves links on requests that omit them.
- With PostgreSQL on UTC, compare the Dashboard and the manager's assistant using sales immediately before, at, and after the shop's midnight boundaries. Include more than 12 stock alerts to check the totals against the capped detail list.
- Verify all five staff roles land on permitted pages, and that the API enforces the same access. Check keyboard navigation and page width at 360 px and desktop widths in both themes. Confirm the POS and warranty tables scroll inside their own wrappers.

- In POS, sell three covered units with two device identifiers. Use a leading-zero IMEI and a mixed-case serial. Verify the public checker accepts both and the receipt shows one shared coverage entry. Verify a duplicate identifier and an underpaid attempt leave stock, audit history and warranties untouched. Repeat checkout without identifiers and check receipt lookup.
- Under throttling, navigate several times in quick succession. The same sidebar should remain visible while the main area displays wireframes. Check the title, active link, Back and Forward, reload, direct links, and a modified click. Simulate an auth server error and an expired session to check retry and sign-in.
- Delay Inventory and customer-detail responses. Start a second search, switch customers, or close the detail panel before the first response arrives. Check that only the latest result appears and a second Save cannot submit while the first is pending.
- **Checkout rules (2026-11-23):** sell ₱100 + ₱100 + a ₱0 freebie with a ₱1.01 discount and check no `sale_items.line_total` is negative. Try a quantity of 10,000 on an untracked item (rejected). Sell a 7-day item and check `ends_on` is six days after `starts_on`.
- **Prices:** in Inventory, save `1e3`, `12.345` and `1000000000` as a price (all rejected), then `15999.50` (saved and sellable in POS).
- **Stale cart:** add an item in POS, change its price in Inventory in another tab, then press Complete sale. After the first rejection the cart shows the new price and the second attempt succeeds.
- **Warranty:** filing a claim on an expired warranty is refused and the File claim button is hidden. Double-clicking File claim creates one claim. As a technician, Update appears only on claims for repairs assigned to you. On the public checker, look up a receipt number with "Receipt number" selected; the 21st lookup within 10 minutes shows the "Too many warranty checks" message.
- **Settings:** block `settings.php` in DevTools and reload Settings; both forms stay disabled and nothing can be saved.
- **Auto sign-out:** set `SESSION_LIFETIME=60`, sign in, leave a staff page untouched for a minute and check it opens the sign-in page; signing back in returns to the same page.
- **Reviews:** set one testimonial's `is_approved` to false in a test database; it disappears from Home and Testimonials.
- **Dark mode:** check the warranty results, the Services repair notice, the mint feature cards and the Testimonials highlight in dark mode.
- Toggle the password with the keyboard and submit with Enter. Open both chat panels, verify pending and retry states, and use Escape to return focus to the launcher. Test FAQ quick questions and the Contact handoff in public chat.


## Automated (no database needed)

```bash
php tests/simple_rag_test.php
```

It checks the chatbot's keyword search, prompt building, the fallback without a Gemini key, and that public facts never include cost prices. See [How the chatbot works](../docs/AI_ARCHITECTURE.md).

Before every commit, also lint what you changed:

```bash
php -l public/api/sales.php      # each changed PHP file
node --check public/assets/js/admin/pos.js   # each changed JS file
```

## Live smoke checklist (development database only)

Sign in as the owner and verify only the owner can open the read-only Staff directory and Settings. Use role accounts provisioned for development by Carlos John C. Aristoki to check that staff permissions limit which screens and actions they can use. Publish a product and find it in the public products API. Complete a POS sale, verify its receipt, and confirm stock decreases and an audit record is created in the database. Check the dashboard, customer and warranty screens, contact details, read-only reviews and both chatbots. Restore temporary development data afterwards.

## Screen check without a database (preview mode)

Admin screens can be viewed with sample data and no PHP session:

- Serve the site on `localhost` port **5500** or **5501** (VS Code Live Server, or `php -S localhost:5500 -t public`), or add `?preview=1` to an admin page URL on `localhost`.
- Preview only works on `localhost`/`127.0.0.1` and only for `/admin/` pages; it can never turn on for a deployed site.
- Changes stay in that browser tab. Use **Exit preview** (top bar or login page) to return to the real sign-in.

For each changed page, check light and dark mode, a 360px-wide window, keyboard navigation, and that the browser console shows no errors.

## Before a release

Run `database/verify_schema.sql` and the chatbot smoke check in [SUPABASE_OPERATIONS.md](../docs/SUPABASE_OPERATIONS.md).

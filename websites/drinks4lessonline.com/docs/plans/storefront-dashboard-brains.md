# Drinks4Less storefront, dashboard, and Brains

One plan for this site. It covers the storefront match, the commerce behaviour from the signed-off notes, the ecommerce dashboard charts, and the Brains sync that admins can enable, time, and run. aaPanel only wakes the script each hour. The live site at https://drinks4lessonline.com/ is view-only: no wp-admin saves, no orders, no setting changes. `NOT_READY.md` stays until the catalogue, one Brains run, and the browser checks below are done. Do not deploy as part of this work.

The homepage in `views/index.ejs` and `public/css/drinks4less.css` was redrawn by hand, so featured cards, reviews, the age popup, and the footer are close and still wrong. Category, product, cart, checkout, and account pages are still the old MultiShop templates (`views/shop.ejs`, `views/detail.ejs`, `views/cart.ejs`, `views/checkout.ejs`). Those pages will not match until their markup is replaced. Styles, images, and HTML come from public pages and from `legacy/`. Where the March 2026 notes say the live site itself regressed (header spacing, discount badge position, blog cards), build the expected layout from those notes, not the broken screenshot.

## How a screen is checked

A screen is done when the small things match, not when the blocks are in the right order. The search dropdown is the example. The header today is only a form that submits to `/shop` (`views/partials/header.ejs`). The live dropdown, for a query such as `dewars`, has to be copied with these details:

- The field keeps the typed query, a search icon on the left, and a clear control on the right. Blur does not wipe the query. Enter opens the full result page.
- The panel is the width of the field, sits directly under it, and stacks above the page. In the screenshot, page text (`ted with l`) shows through the right edge of the panel. That leak is a defect. The panel clips its children and does not let the product description show beside it.
- Results are two columns. Each hit is a photo, an uppercase name that wraps inside the cell, and the price with the symbol after the amount and no space (`15.50$`), which is already how `views/partials/price.ejs` renders money.
- An odd last hit does not leave a painted empty cell. The gray block on the last row of the screenshot is a defect. Do not copy it.
- A full-width `VIEW ALL RESULTS` row opens `/shop?search=`.

The same pass applies to every screen in this plan: overflow, empty cells, currency position, clipping, stacking, and alignment on desktop and a phone width.

## 1. Visual port

Shared chrome first, then each template.

- Age gate in `views/partials/age-gate.ejs`. Restyle it to the live card: yellow `AGE VERIFICATION`, the adult copy, outlined pills. Issue 252 puts “I am under 18” on the left and a yellow “I am 18 or older” on the right. Text stays editable in admin. Under 18 stays on the forbidden screen. Cookie remembers a yes for 30 days. HTML stays in the page so Google can still read it.
- Header: sticky on scroll (issue 120), yellow full-bleed rule, “Buy More Pay Less” centred under the logo, larger search, Help as a button (issue 242). Top bar “Details” links to the shipment section of the FAQ and opens in a new tab. Mobile menu is full width, with Cigarettes visible above the search. Search behaviour is the dropdown above.
- Featured products: same card chrome as the live carousel (border, crown, name, category line, price, arrows, dots). Mobile title is smaller and left-aligned, Shop Now sits under the row, arrows stay visible (issues 118, 126).
- Home mosaic, testimonials, and editorial/blog cards match the previous live layout (issue 243), not the current broken blog block.
- Footer: full-bleed black band with the content width of the live footer, not a stretched full-viewport block. Promises row, columns, newsletter, Instagram and Facebook (`Drinks4Less_lb`). Mobile footer stays compact (issue 204).
- Then replace inner templates, still on our data: category listing (100 products per page, no 20/50/100 switch), product page, quick view, cart, checkout, account, contact, FAQ, our story, blog. Quantity controls stay side by side. Hearts are outline or yellow, not checkmarks. Guerra green `#2E7D32` in `views/layout.ejs` becomes the live black and yellow.

Images already under `public/images/d4l/` and the legacy uploads folder are reused. Missing art is saved from the live site by URL, then stored as WebP through the existing image pipeline.

## 2. Commerce behaviour from the test notes

Shipping zones already exist in `src/services/shippingService.ts` and stay.

- **Buy more, pay less.** Products tagged this way get quantity tiers (read the rules from the WooCommerce backup). Badge sits on the top right of the photo on featured, listing, product, related, and quick view. The product page and quick view show the tier buttons. Cart and checkout show unit price, discount percent, discounted unit price, then Total Before Discount and Discount before subtotal. Cart has no Total line. Discount math is `qty × unit discount` (issue 228).
- **Country of origin and fabrication type.** Stored from Brains and shown on the product. Filters: cigarettes by brand and featured; cigars by fabrication (hand-made / machine-made) and featured; shisha by featured; wines by country. In stock starts checked. Mobile filters show a count, “Show results”, and clear all.
- **Date of birth.** Required on register, checkout registration, and profile. Must be 18+. Format `dd/mm/yyyy`. Android default is today minus 18 years so the year is usable. Checkout registration returns to checkout with the cart intact, with a confirmation, not to the account page.
- **Order review.** After an order is completed, the customer can rate it (stars required, message optional) from the order page and from a link in the completed-order email. Success message on screen.
- **Order again.** A clear button high on the past-order page copies the lines back into the cart.
- **Gift wrap.** On checkout only. Admin-editable fee, default $2, caption `Wrap as Gift (+$2)`, line in the totals. Message box only when checked, 300 characters, counter, line breaks. Choice survives a trip back to the cart. Included in customer and admin emails. A gift order can be paid with Whish.
- **Shipping and pickup.** One billing/shipping address. State is required and labelled Area. City dropdown is hidden; the street field is “Address details” and holds the town. Fee comes from that area ($1–$5, editable). Pickup (Zouk Mosbeh and Sahel Alma, with the map link) charges $0 and does not reset when the address changes. The radio label and the total show the same fee. Whish orders stay pending until staff confirm them; the customer cannot pay or cancel them. The received email (not the completed email) has the bold Whish instructions and the WhatsApp number, and the wording is editable in admin.
- **Stock.** Add to cart cannot exceed `AvQty`.
- **Also from the notes:** 8-digit Lebanon phone, contact form (phone optional, confirmation above the button, recipient editable, customer gets a numbered copy), related products, packing-slip print, coupons, newsletter checkbox on the profile, password field that does not block a profile save, admin email on new registration.

A cookie banner is new (it is not in the test notes). It blocks analytics until accepted. The analytics slot in the layout already exists.

## 3. Ecommerce dashboard

`admin/views/dashboard/ecommerce.ejs` is four stat cards, a row of links, then tables for 10 orders, 10 low-stock products, and 8 recent customers. Charts go above those tables. The CMS dashboard and the reports page stay as they are.

```mermaid
flowchart TB
  header[Switcher and Sync from Brains]
  kpis[Revenue Orders Units Average order]
  charts[Sales and orders chart plus Units chart]
  bars[Most sold products plus Top customers]
  links[Compact quick links]
  tables[Latest 5 orders and low stock]
  header --> kpis --> charts --> bars --> links --> tables
```

- Range links: 7, 30, and 90 days via `?range=`. Default 30. Zod accepts only those three values; anything else falls back to 30.
- KPI row: revenue, orders, units sold, average order value. Low stock leaves the hero row; its count stays on the small table.
- Wide chart: daily revenue as an area and daily order count as a line, two axes. Beside it: daily units sold.
- Horizontal bars: top 8 products by units, top 8 buyers by amount spent. Tooltips show the other figure.
- A period with no sales shows “No sales in this period” instead of an empty canvas.
- Latest orders and low stock move under the charts and show 5 rows. The recent-customers table is removed.
- Chart boxes have a fixed height and `responsive: true` so they stack on a narrow screen.
- Money uses the store symbol after the amount (`15.50$`), the same rule as the storefront. The symbol comes from ecommerce settings, with `$` when the setting is empty.
- Chart.js 4 loads only on this page, pinned from jsDelivr the same way `admin/views/admin-layout.ejs` loads Sortable. The script sits after the canvases. Chart styles go in `admin/public/css/admin.scss`, not in the synced `vendor.min.css` or `app.min.css`. Colours stay the existing admin card colours.
- New `dashboard.*` labels go in `data/locales/{en,fr,ar,ru}.json`. The admin loader warns and prints the raw key when one is missing. Reuse `dashboard.latestOrders`, `dashboard.lowStock`, and `common.viewAll`. Public SEO still does not advertise French, Arabic, or Russian as storefront languages. Those files exist because the admin already speaks them.

Data in `admin/services/reportsService.ts`, cancelled orders excluded. `docs/production-stability-guide.md` forbids a subquery per row. `orders` has `idx_created_at`, and `DATE(created_at)` cannot use it, so every new filter is `created_at >= ? AND created_at < ?`.

- `getDailySales` uses two queries. Revenue and order count come from `orders` alone, so joining line items cannot multiply `total_amount`. Units are `SUM(order_items.quantity)` for those orders. Missing days are filled with zeros in TypeScript.
- Best sellers reuse `getBestSellingProducts` with that same range, limit 8.
- Top buyers are one `GROUP BY customer_email`. Guest orders have no `customer_id`, and the current top-customers query joins `users`, so it drops them. The email is on every order.
- KPI totals are the sums of the daily series, so the cards and the lines match.

Chart payloads go in `<script type="application/json">` via `JSON.stringify`, with `<` escaped. Admin routes keep the existing try/catch style. The dashboard stays on `requireAdminAccess()`.

## 4. Brains sync

`src/services/brainsSyncService.ts` already retries and writes stock, price, category, brand, and a picture. It stores `ProductDetails` as the short description and drops several fields. Change the mapping to:

- `ProductCode` to SKU
- `ProductName` to name and short description
- `ProductDetails` to long description
- Category, SubCategory, Brand, `FabricationType`, `CountryOfOrigin`
- `Saleprice` and currency
- `AvQty` to stock; `0` is out of stock
- `ProductPicture` to image

Picture lookup uses the API filename, then `SKU.jpg`, then the SKU without leading zeros, and ignores a `-scaled` suffix. Files already live in `legacy/drinks/public_html/wp-content/uploads/product-images`. A removed picture unpublishes the product, deletes the stored image, and logs the SKU. A picture coming back publishes it. Products outside Cigarettes, Cigars, Shisha, Spirits, Wines, and Gifts stay unpublished. Logs include the SKU and never the API key or secret. The service keeps its 10 connection retries. The catalogue loop and the `sharp` import stay as they are.

### Cron, not a timer inside the website

Today `src/app.ts` starts a `setInterval` of 24 hours only after the HTTP listen path, and only when `BRAINS_SYNC_ENABLED=true`. That timer never fires on the HTTPS path, waits a full day after every restart, and resets when aaPanel restarts the site. The old WordPress job `update_stock_from_api` ran at midnight and failed because the Brains host is asleep then. Daytime manual runs worked. Issue 254 says that job disappeared from the CMS.

The website does not edit aaPanel’s crontab. Shop admins control the schedule from the ecommerce dashboard. aaPanel only wakes the script.

- Remove the `setInterval` from `app.ts`. Do not start the sync inside the web process.
- `npm run brains:sync` uses `ts-node`, which is not on the server. Move the runner under `src/` so `tsc` emits it. `scripts/sync-brains-stock.ts` is outside `tsconfig.json` `include`. Production command is `NODE_ENV=production node dist/src/scripts/sync-brains-stock.js` from `/www/wwwroot/drinks4less.liteweb.info`, using the same Node binary as the aaPanel start script. It loads `.env.production` and exits non-zero on failure.
- aaPanel cron runs once an hour, at minute 0, as user `www`. The script reads two settings from `site_settings` (same store as `admin/services/ecommerceSettingsService.ts`): enabled (default on) and hour `0–23` in `Asia/Beirut` (default `10`). It syncs only when enabled, the current Beirut hour equals that setting, and today’s Beirut date has not already completed a run. Otherwise it exits 0 without calling the API. A manual run ignores the hour and the already-ran-today check.
- `flock -n` on `logs/brains-sync.lock` so a long run, the hourly tick, and a manual run cannot overlap. Output appends to `logs/brains-sync.log`.
- Launch step, recorded on `NOT_READY.md`: create that hourly aaPanel cron once after the first deploy. Deploys do not wipe it. Changing the hour later does not require opening aaPanel. `logs/` stays out of git.

### Controls on the ecommerce dashboard

Super Admin and Admin see the Brains controls on the ecommerce dashboard. Content Manager and Accounting do not.

- Enable or pause the daily run.
- Pick the hour in Beirut time. Default is 10:00. Saving the hour is what changes the schedule.
- **Sync from Brains** starts the same compiled script immediately. If the lock file is held, the button says a sync is already running and returns immediately.
- Last run time and success or failure, the latest lines of `logs/brains-sync.log` from a bounded tail (not the whole file), and a download of that one file. The path is fixed in code.

Staff get no aaPanel account, no SSH, and no other file. This replaces the missing WooCommerce cron button. There is no second in-memory lock beside `flock`.

## 5. SEO

Already in place: unique titles, meta description, canonical, Open Graph, Twitter card, a JSON-LD hook, and an admin field for the analytics script.

Not safe to launch with:

- `public/robots.txt` is `Disallow: /`. At launch it allows public pages and blocks account, cart, checkout, and admin.
- Add `/sitemap.xml` for home, categories, products, and content pages, and point `robots.txt` at it.
- Add 301s from the live WooCommerce URLs (`/product/…`, `/product-category/…`, blog, trailing slash), built from the legacy permalinks before cutover.
- Product pages need Product schema (name, SKU, image, price, currency, availability).
- Each product and page keeps an editable meta title and description, copied from the live site where it already ranks. A short admin note tells them where to edit phrases (issues 75, 95, and 225).
- The age gate stays an overlay, not a redirect.
- Do not advertise Arabic, French, or Russian as alternate public languages.
- Remove any `localhost` image URLs.

After deploy: submit the sitemap in Search Console and watch 404s for a week.

## 6. How we know it matches

Side-by-side in the browser, desktop and a phone width: home, one category, one cigar, one wine, search (the dewars details above, including no leaked page text and no empty gray cell), cart, checkout (delivery, pickup, gift, Whish), account, a completed order (review and order again), contact. Then the ecommerce dashboard: 7, 30, and 90 day ranges, four charts, tables of at most five rows, the Beirut hour control, and Sync from Brains reaching “running” or “already running” without waiting on the catalogue. Live site is only viewed. Then `npm run typecheck`, `npm run lint`, and `npm run build` inside the site folder. Locale JSON loads at process start, so the dev server has to restart before new admin labels appear.

## Stages

Work proceeds in this order. Each stage can stop before the next one starts.

1. Visual chrome, including the search dropdown.
2. Inner pages (shop, product, quick view, cart, checkout, account, content).
3. Commerce behaviour from the test notes.
4. Ecommerce dashboard charts.
5. Brains field mapping and the hourly aaPanel tick.
6. Dashboard schedule controls (enable, Beirut hour, run now, log tail).
7. SEO.
8. Browser check, then typecheck, lint, and build.

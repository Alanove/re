# Storefront performance playbook

This is the checklist that took drinks4less (`websites/drinks4lessonline.com/`) to a fast homepage and catalog. Apply it to one site at a time. Copy the pattern, and keep that site's own fonts, colours, layout, and image quality.

The reference implementation lives in that site's `src/app.ts`, `views/layout.ejs`, `views/partials/deferred-stylesheet.ejs`, `src/services/middlewareService.ts`, `src/services/productService.ts` (`getStorefrontListing`), and `admin/services/homePageSectionService.ts`. Cloudflare notes for that site are in `websites/drinks4lessonline.com/config/CLOUDFLARE_CACHE.md`.

Two kinds of work are in here. Every public site can use the browser and delivery steps. Only shop sites with a large catalog need the database steps.

## Keep the page the same

- Raster images stay on the shared WebP pipeline (`imageProcessingService`, named size presets). Listing thumbs stay at the size the site already uses. The drinks4less pass left WebP quality at 82 and listing thumbs at 480px.
- Page size, sort, filters, prices, badges, and sold-out state stay as they are. On drinks4less the catalog page size stayed at 100.
- Each HTML response stays uncached. CSRF tokens, the cart count, and wishlist hearts are per visitor. Cache data and static files, and leave the rendered page alone.
- Static files stay served by the Node app unless that site's nginx vhost already serves `public/` itself. A checked-in nginx file that belongs to another domain is left alone.

## 1. What the browser downloads

The drinks4less storefront could not paint until a legacy stylesheet imported Montserrat from Google, and the layout also loaded Nunito from Google, full icon fonts, and scripts in the head.

On the site you are changing:

- Self-host the font the storefront actually uses, and only the weights that appear in the CSS. Put them in `public/fonts/<family>/` as `.woff2`. Declare them with `@font-face` and `font-display: swap` in the site stylesheet. Preload the body weight only:

  ```html
  <link rel="preload" href="/fonts/<family>/<family>-400.woff2" as="font" type="font/woff2" crossorigin>
  ```

  Remove every Google Fonts `<link>` and every `@import` of a Google Fonts stylesheet. That import is render-blocking even when it sits inside a CSS file.

- Load icon fonts, lightbox CSS, and any other stylesheet the first screen does not need through `views/partials/deferred-stylesheet.ejs`:

  ```html
  <link rel="stylesheet" href="<%= href %>" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="<%= href %>"></noscript>
  ```

  Include Bootstrap Icons, Fancybox, and similar files only on the routes that use their classes. On drinks4less, Fancybox is the product page (`needFancybox`) and Bootstrap Icons are project pages (`needBootstrapIcons`).

- Drop a legacy theme stylesheet (drinks4less dropped MultiShop `styles.css`) on the routes the site's own stylesheet already draws. Account, checkout, and any page that still depends on the legacy sheet keep it. Set a flag in middleware the way `storefrontCssOnly` is set in `middlewareService.ts`, and branch on it in the layout.

- Put `defer` on jQuery, Bootstrap's bundle, and the site's `app.js`, in that order. A homepage slider that does not use jQuery can run without waiting for it. Production can serve a minified `app.min.js`; development keeps `app.js`. Both URLs take `?v=`.

- The first hero image is the LCP element. Preload the same URL the `<img>` will request, including a `?v=` query when the file is a baked asset. On the image itself set `fetchpriority="high"`, `decoding="async"`, and real `width` and `height`. Later slides use `loading="lazy"`. When a slide has a phone image, preload each URL with a `media` query and keep the desktop image on desktop. `HomeController` sets `heroPreloadUrl` from the first slide so the `<head>` and the `<img>` stay in sync.

- A large visual that is only a CSS `background-image` cannot be preloaded or given `fetchpriority`. Use an `<img>` (or `<picture>`). A banner below the first screen uses `loading="lazy"`.

- Product cards that already reserve space with `aspect-ratio` can keep that. Hero, logo, and mosaic images still get width and height so the first paint does not jump.

- `preconnect` only the origins that view will request. Remove leftovers from Google Fonts or a CDN the page no longer uses.

- Every face on the first screen is `.woff2`, including the heading face. A leftover `.ttf` still sits on the critical path. Keep the `.ttf` only as a fallback in the same `@font-face`.

- `defer` a carousel library the same way as jQuery when the page needs it. Do not leave Swiper, Fancybox, or the site script without `defer`.

- Do not cover the page with a loader that hides on `window.load`. That waits for every image.

- The analytics snippet from site settings stays off until a consent cookie is set. Show a small banner, set the cookie on accept, and reload so the next HTML includes the snippet. The Meta Pixel stays immediate when an app id is set. Third-party pixels still use main-thread time.

- Rasters already on disk that skipped the WebP pipeline (old slides, banners, logos) get a one-off convert to WebP at the displayed pixel size. Quality and listing-thumb size stay where the site already has them. If the WebP is not smaller than the file it came from, keep the original and point the page at that. A helper such as `preferWebpPublicUrl` serves the sibling `.webp` only when that file exists.

`assetVersion` comes from `ASSET_VERSION`, or from `package.json` `version` when that env var is empty (`src/config/env.config.ts`). Every CSS and JS URL in the layout uses `?v=<%= assetVersion %>`.

## 2. Response delivery

In `src/app.ts`, matching drinks4less:

- `compression` for HTML, CSS, and JS. Skip responses whose `Content-Type` is `image/*`. Honour `x-no-compression`.
- In production only, `app.set('view cache', true)` so EJS compiles each template once. The HTML output stays the same.
- `express.static` for `public/` and `admin/public/` sets `Cache-Control`:
  - `public, max-age=31536000, immutable` for `.css`, `.js`, fonts, and site images. CSS and JS are safe to mark immutable because the layout cache-busts them with `?v=`.
  - `public, max-age=604800` (7 days) for anything under `uploads/`. Uploads are replaced in place, so they are not `immutable`.
  - `public, max-age=31536000` for the remaining static files.

On Cloudflare, set Caching → Configuration → Browser Cache TTL to **Respect Existing Headers**. A Cache Rule or Page Rule that forces a short TTL on `/css/*`, `/js/*`, `/images/*`, or `/uploads/*` overrides these headers, and Lighthouse then reports a short cache lifetime. After a deploy, purge only when a changed file is not already cache-busted by `?v=` or by a new path. Copy this paragraph into the site's `config/CLOUDFLARE_CACHE.md` when that site uses Cloudflare.

## 3. Catalog and homepage queries

Skip this section on a brochure site. It applies when category, search, and sale pages load the catalog.

drinks4less was loading up to 100,000 products (`SELECT p.*`, including descriptions and every gallery image) and then filtering and slicing in memory. Colour swatches were one attribute query per product.

Replace that storefront path with a dedicated query. Leave `getProducts` for admin and other callers.

- `productService.getStorefrontListing` paginates in SQL. The page query returns only the columns the card uses (name, slug, price, compare-at price, stock, flags, brand, country, fabrication, volume tiers, primary image thumb). Descriptions stay off this query. One primary image per product, not every gallery row.
- Price range, brands, countries, and fabrication come from grouped queries on the same filtered set. The price range is the min and max before the price filter is applied. Stock defaults to in-stock unless the request says otherwise.
- `attachColorOptionsForListing` loads variants and attributes for the whole page in two queries (`product_id IN (?)` and `getProductAttributesForProducts`), then builds swatches in memory.
- Add an index only when `EXPLAIN` on the new listing query shows a missing one. The indexes in `data-migration/2026-01-28-performance-indexes.ts` are already there on the shop sites that have that migration; do not add them again.

Shared work that used to run on every request:

- Homepage sections (`HomePageSectionService.resolveForStorefront`) are cached for 60 seconds. `invalidateStorefrontCache()` runs when an admin saves a homepage block, reorders blocks, edits the slider, or changes a product those blocks show. The next request rebuilds the payload.
- E-commerce settings are cached for 30 seconds inside `EcommerceSettingsService`. `updateSettings` clears that cache, so an admin save is visible on the next request.
- The header category list is cached for 60 seconds in `middlewareService`.
- The header cart badge uses `cartService.getCartItemCount`, which is `SUM(quantity)` for that cart. A missing guest cart still shows 0. A cart row is still created only when someone adds an item.
- The homepage does not query the wishlist again. Middleware already set `wishlistProductIds`.
- An empty shop page that only needs one Open Graph image loads that one image on the shop route. It does not build a featured-product pool in global middleware.

## 4. Check before and after

Run this from the site folder. `npm run dev` is not the gate.

```text
npm run typecheck
npm run lint
npm run build
```

All three must finish with zero errors.

Before editing, record TTFB and HTML size for `/` and for the heaviest public page (on a shop: one busy category, the all-products page, the sale page, and a search). Save the desktop and mobile look of the hero and one content card.

After the change, those times and sizes should drop, and the pages should match the saved look. Then walk the site in the browser. A screenshot by itself is not the test.

- Home: hero advances, dots work, carousels scroll, section links go to the right URLs, forms still validate.
- Shop, when the site has one: page 1 shows the same products in the same order; filters show the same options; pagination and sort still match; search suggestions still return the same kind of hits.
- Add to cart, the quantity stepper, the wishlist heart, and both header badges work for a guest and for a logged-in customer.
- Product gallery zoom still works. Quick view still opens.
- Mobile width: menu, any filter drawer, and the hero.
- After saving a homepage block in admin, the public home shows it on the next load.
- Fonts, icons, spacing, and image sharpness match the before screenshots.

Record Lighthouse (or a performance trace) on the home page and on one inner page for LCP, CLS, and TTFB. Image-quality settings stay where they were. A higher score from a blurrier picture is a failed check.

## Applying this to another site

1. Name the site. Work only in `websites/<domain>/`.
2. Read that site's rules under `.cursor/rules/sites/<folder>/` before editing.
3. Diff its layout, main stylesheet, and `src/app.ts` against the drinks4less files named above. Apply the sections that site is missing. A brochure site stops after sections 1 and 2. guerrasports.com is the second site this checklist was run on: self-hosted Montserrat and Sui Generis, deferred scripts, the homepage hero preload, and WebP siblings for slides, the shop banner, and the logo. It still serves MultiShop `styles.css`, because that site has no replacement stylesheet.
4. Repeat the check in section 4 on that site.
5. Deploy that site alone with `scripts/deploy/deploy.ps1 -Site <domain>`, following `docs/deployment.md`.

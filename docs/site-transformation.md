# Legacy site transformation playbook

This playbook turns a legacy site of the "re-petroleum" family into a Node.js CMS site with a new design. Five more sites share the same legacy shape. Their designs differ; this pipeline does not.

The first site built with it is R&E Petroleum (`websites/re-petroleum.com/` in this repo). Throne Trading (`websites/thronetrading.com/`) is the second and the latest finished site: it adds the product catalog (products, categories, brands) and the WebP media pipeline. Start new sites from `websites/thronetrading.com/`; use R&E Petroleum only as the reference for brochure-style sites without a catalog.

## Repository layout

- `websites/<domain>/`: one complete site per folder, named by its domain. Each has its own `package.json`, lockfile, `.env`, `transform.config.json`, and source tree. Run site commands from inside this folder.
- `packages/<name>/`: code shared by several sites, such as `packages/rich-text-editor/`. Sites build from it through a site npm script; never copy a package into a site.
- `docs/` and `scripts/` at the root: cross-site documentation and tooling only.

Paths in this playbook (`src/...`, `admin/...`, `data/...`) are relative to the site folder unless they start with `websites/`, `packages/`, or `docs/`.

## Legacy shape this playbook expects

- A content export workbook (`.xls`, BIFF) with at least these sheets:
  - `Pages`: `PageId`, `ParentId` (`-1` for top level), `URL` (slug), `Title`, `Header`, `SmallDescription`, `PageContent` (HTML), `Status` (`1` = published), `Image`, `Ranking`, `Keywords`, `DateModified`.
  - `PageImages`: `ImageId`, `PageId`, `Sort`, `Caption`, `FileName`, `Width`, `Height`.
  - Album sheets (`PhotoAlbums`, `PhotoAlbumImages`, ...) may exist and are empty on this family; the importer ignores them.
- Live URLs are nested by `ParentId`: `/parent-slug/child-slug`.
- Gallery photos live at `/Prv/Images/Pages/Page_{PageId}/Large/{FileName}` (thumbnails under `/Thumb/`). The original file at `Page_{PageId}/{FileName}` returns 404. Page hero images use `Page_{PageId}/{name}-l{ext}`. Inline content images often live at `/Prv/Images/Static/...`.
- Some inline content points at folders that no longer exist on the live server (`/images/pages/material-supply/`, `/re-pfm/...`). The downloader strips those `<img>` tags and unwraps those links.
- One page (here `contact-us-footer`) holds the footer office blocks. It is data, not a route.

If a new site differs from this shape, change the importer for that site and record the difference in its `transform.config.json` `legacy` block.

## Inputs (all variables, never hardcoded)

Every site has `websites/<domain>/transform.config.json`. Scripts read only this file for site-specific paths.

| Key | Meaning |
| --- | --- |
| `siteKey` | Short id, used for the session cookie name and logs |
| `siteName` | Public brand name |
| `legacySiteUrl` | Live legacy site; the only host images are downloaded from |
| `cmsSource` | Path of the CMS tree the admin assets are synced from |
| `contentWorkbook` | Path to the `.xls` export, relative to the site folder |
| `contentSeed` | Site copy the workbook does not hold (home sections, office overrides, settings, page icons, title fixes, asset aliases), relative to the site folder |
| `designDir` | Folder with the HTML design mocks, relative to the site folder |
| `outputDir` | Site root, normally `.` |
| `port` | Dev port (each site gets its own) |
| `logo` | `url` to download, `localPath` to save, and a `note` on which part of the file is used |
| `legacy` | Image path pattern, footer page key (`null` when the site has none), contact page key, uploads mirror prefix. Optional `localRoot`: a local copy of the legacy web root (relative to the site) that assets are read from before falling back to `legacySiteUrl`. Optional `hiddenPageKeys`: workbook pages that are imported as drafts and kept out of menus. Optional `bannerPattern`: legacy page banner path (`{url}` is the page URL). Optional `fuelPrices`: legacy config file and keys that seed the first fuel prices (Bypec only) |
| `catalog` | Optional. Present only on catalog sites; see "Catalog sites" below |
| `cmsSync` | Admin static files and folders copied from `cmsSource` |

Blank config for the next site:

```json
{
  "siteKey": "",
  "siteName": "",
  "legacySiteUrl": "https://www.example.com",
  "cmsSource": "",
  "contentWorkbook": "../export.xls",
  "contentSeed": "content/seed.json",
  "designDir": "../design",
  "outputDir": ".",
  "port": 3041,
  "logo": { "url": "", "localPath": "/uploads/site/logo.png", "note": "" },
  "legacy": {
    "pageImagePattern": "/Prv/Images/Pages/Page_{pageId}/Large/{fileName}",
    "footerPageKey": "contact-us-footer",
    "contactPageKey": "contact-us",
    "uploadsMirrorPrefix": "/uploads/legacy"
  },
  "cmsSync": {
    "adminPublicFiles": ["css/vendor.min.css", "css/app.min.css", "js/vendor.min.js", "js/app.min.js", "js/custom.js"],
    "adminPublicDirs": ["css/images", "webfonts"]
  }
}
```

## What is shared and what is per site

Shared core (copy from the latest finished site, do not rewrite):

- `src/` server: Express 5, ESM TypeScript, Service-Repository layers, Zod schemas, Helmet, rate limits, CSRF, `asyncHandler`, one error middleware, scrypt passwords, session store.
- Admin modules: login, users, profile, dashboard, pages (with gallery), home sections, menus, site settings, offices, inquiries, image upload and the rich-text editor APIs. Catalog sites add Products (specs editor, gallery), Categories and Brands.
- Media: `imageProcessingService.ts` (sharp, WebP, size presets), `mediaService.ts`, `mediaRepository.ts`, `src/middleware/upload.ts`, the picker partial `admin/views/partials/media-picker.ejs`, and `scripts/check-media.ts`. See "Media pipeline" below and `.cursor/rules/cms-media.mdc`.
- `admin/views/` and `admin/public/js/re-admin.js`, `admin/public/js/editor-mount.js`, `admin/public/css/admin.scss`.
- Rich text editor: the shared package `packages/rich-text-editor` at the repo root (do not copy it into the site). The site's `editor:build` script runs `node ../../packages/rich-text-editor/esbuild.config.mjs --out admin/public/editor`, so `npm run editor:build` bundles it into `admin/public/editor/` (`editor.js`, `editor.css`, `rte-content.css`, `templates.json`, icons); commit that output. Public pages load `/admin/editor/rte-content.css` for template, image and table styles. Swatches and template colours read the `--color-*` variables emitted from `$css-colors` in `_tokens.scss`, so keep those names. The server sanitizer (`sanitizeService.ts`) keeps author HTML and strips only scripts, styles blocks, forms, embeds, event handlers, script URLs and iframes other than YouTube / Vimeo.
- `scripts/`: `sync-cms.ts`, `import-legacy.ts`, `download-assets.ts`, `seed-admin.ts`.
- `public/scss/` partial layout (`_tokens`, `_base`, `_layout`, `_header`, `_footer`, `_buttons`, `_cards`, `_bento`, `_forms`, `_hero`, `_inner-page`, `_gallery`, `_home`, `main.scss`).
- Build gates and the browser check after every UI change (`.cursor/rules/node-backend.mdc`).

Per site:

- `transform.config.json` values.
- `public/scss/_tokens.scss` values (palette, type scale, spacing, radii) from that site's design mocks.
- `views/` templates where the new design changes structure.
- `data/` content (generated by the importer, then edited in admin).
- Logo choice and crop, office list, colors, copy.

## Keep core, theme, and content apart

| Layer | Location | Replaced when a newer CMS is merged? |
| --- | --- | --- |
| CMS core | `src/`, `admin/`, `scripts/` | Yes |
| Admin theme assets | `admin/public/` (synced from `cmsSource`) | Yes, via `npm run cms:sync` |
| Public theme | `views/`, `public/scss/`, `public/js/` | No |
| Content | `data/`, `public/uploads/` | No |

Never put site copy or colors in `src/`. Never put data access in `views/`.

## Steps for a new site

1. Create `websites/<domain>/` by copying the latest finished site, then delete its `data/*.json`, `public/uploads/`, `dist/`, and `node_modules/`. Keep the JSON save backup that comes with the copy: `src/vendor/json-backup/`, the `json-backup:build` script, `data-backups/` in `.gitignore`, and `data-backups` in `deploy.json` `protect`. Live JSON writes stay on `writeJsonFileSync` (see `.cursor/rules/json-backup.mdc`).
2. Fill in `transform.config.json`.
3. `npm install`, then `npm run cms:sync` to copy admin theme assets from `cmsSource`.
4. Write `content/seed.json` for the site. Values prefixed `legacy:/path` become downloaded assets under `/uploads/legacy/path`; values prefixed `page:key` become that page's URL. `assetAliases` maps a dead legacy path to the path that works on the live server. Each `offices.<id>` override can set `mapQuery` (an address or place name); the Contact page shows a tabbed Google Map embed (`https://www.google.com/maps?q=...&output=embed`, no API key) for offices that have one, and editors can change it under Admin > Offices. `https://www.google.com` is in the CSP `frame-src` for this.
5. `npm run import:legacy` reads the workbook and the seed and writes `data/pages.json`, `data/menus.json`, `data/home.json`, `data/offices.json`, `data/page-images.json`, `data/settings.json`, and `data/asset-manifest.json`. Page HTML is sanitized, legacy image and document URLs are rewritten to `/uploads/legacy/...`, and legacy page links are rewritten to the new nested URLs. Empty leaf pages are imported as drafts. Add `--force` to re-import over existing data; users and inquiries are never touched.
   - Page HTML also passes through `scripts/lib/normalize-legacy-html.ts`, which repairs common CMS-editor markup:
     - Paragraphs that are only bold `N. TITLE` text become `<h3>` headings in title case.
     - Runs of `<p>- item</p>` become one `<ul>`.
     - Empty headings and paragraphs are dropped.
     - Links whose visible text is a domain get their `href` rebuilt from that text.
     - A table whose first row starts with an empty cell becomes a table with a `<thead>`; a headerless table directly after a matching headed table is merged into it; an `Origin`/`Country` column is title-cased with spelling fixes (`COUNTRY_FIXES`).
     - Every table is wrapped in `<div class="table-wrap">`.
     - An in-page anchor list (`<ul>` of `#links`) is rebuilt from the `<h2><a id>` anchors in order.
     - Three or more consecutive `<h3>` + `<ul>` pairs are grouped into `<div class="prose-grid">` cards.
   - The sanitizer allows only the classes `prose-grid`, `prose-card`, and `table-wrap` on `div` for this. Content already normalized is left alone.
   - The contact page's legacy body is not imported (`content` is empty); the Contact view renders offices from `data/offices.json`.
6. `npm run download:assets` downloads every manifest entry into `public/uploads/` (six at a time, trying each candidate URL in turn), including the logo. Files already on disk are skipped unless `--force` is passed. Entries that fail are marked `missing` in `data/asset-manifest.json`. The script then clears hero images, removes gallery rows, and strips content `<img>` tags and links that point at missing files, and records gallery image sizes.
7. Copy `.env.example` to `.env`, set `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, then `npm run seed:admin`.
8. Convert the design mocks:
   - Take colors, type scale, spacing, and radii from the mock's Tailwind config into `_tokens.scss`.
   - Rebuild sections as SCSS components with semantic class names. Do not ship the Tailwind CDN or utility class strings.
   - Do not ship mock placeholder images or mock brand names.
9. Run `npm run typecheck`, `npm run lint`, `npm run build`. All must pass with zero errors. Run `npm run media:check`; it must report the native sharp backend.
10. `npm run dev`, then in the browser: home, one page of each top-level section, a nested page, contact form (invalid and valid submit), admin login, a page edit, a home section edit, a menu edit. Check the logo on every page. On catalog sites also test: `/products`, a category with brand filter and page 2, a product (gallery, lightbox, enquiry form invalid and valid), `/brands` and one brand page, a few legacy URLs from `data/redirects.json` (expect 301 then 200), and in admin a product edit with an image upload (a `.webp` and `-thumb.webp` must appear) and image removal (both files must be deleted). Repeat the key pages at a 390px viewport and confirm there is no horizontal scroll.

## Catalog sites (products, categories, brands)

Use this when the legacy site is a product catalog: a `products` page whose children are categories, whose children are products, and a `PageType` column that marks each product's brand. Add a `catalog` block to `transform.config.json`:

| Key | Meaning |
| --- | --- |
| `productsRootKey` | Workbook page URL of the catalog root (its children become categories) |
| `brandPageTypes` | Map of workbook `PageType` value to brand name. Each entry becomes a brand; products with that `PageType` are linked to it |
| `brandLogoPattern` | Legacy path of brand logos, with `{slug}` |
| `sliderConfig` | Optional legacy slider config file (relative to `legacy.localRoot`) used for home hero slides |
| `slideImagePattern` | Legacy path of slide images, with `{image}` |

Add a `catalog` block to `content/seed.json`:

- `orphanCategory`: category slug for product rows whose parent page no longer exists.
- `draftCategories`: categories imported as drafts even when they have products.
- `categoryOrder`: category slugs in display order; categories not listed sort after these.
- `categoryOverrides.<slug>`: optional `name`, `summary`, and `icon` (a Material Symbols name).
- `brands.<slug>`: optional `name`, `summary`, `website`, and `featured` (shown in the home brand strip, default `true`).
- `featuredProducts`: product slugs flagged as featured on the home page.

What `npm run import:legacy` does on a catalog site:

- Pages outside the catalog root import as normal pages. Category and product rows write `data/categories.json`, `data/products.json`, and `data/brands.json`.
- Product specs come from `scripts/lib/product-specs.ts`. Short `Label: value` lines become rows in the product's `specs` list, and a `Model:` line fills `model`. The remaining HTML is tidied into the description. A product whose content was all specs has an empty description, which is expected.
- Two product rows in the same category with the same slug and the same text are imported once. The importer prints the skipped rows.
- Product slugs drop the legacy `_123` suffix and are made unique within their category.
- A category with no published products becomes a draft.
- Every legacy category and product URL is written to `data/redirects.json`, and the server answers it with a 301. Admin slug or category changes add new redirects automatically.

Public routes are `/products`, `/products/<category>`, `/products/<category>/<product>`, `/brands`, and `/brands/<brand>`. Category and brand listings have a brand or category filter and pagination (24 per page, with a canonical URL per page). The sitemap includes every published category, product, and brand. The product page enquiry form saves to Inquiries with the product attached.

## Media pipeline (all sites)

The rules are in `.cursor/rules/cms-media.mdc`. In short:

- Every image or file field in admin uses `admin/views/partials/media-picker.ejs`. The picker shows the current file, a live preview of the new choice, accept and size hints, a clear button, and Remove. Galleries use the `multiple` mode.
- Every raster image is converted to WebP by `imageProcessingService` and saved with a `-thumb.webp` sibling (400px). This covers admin uploads, editor uploads, `download:assets`, and the importer. The presets give the maximum box in pixels: `hero` 2000, `slide` 2000, `gallery` 1600, `content` 1600, `product` 1400, `social` 1200, `card` 800, `logo` 600, `thumb` 400. Images are never enlarged.
- Favicons are saved as 512px PNG. SVG is rejected. Uploads are checked by MIME type and by magic bytes.
- Width and height are stored with each image so views can set them.
- Replacing or removing an admin-uploaded file deletes it and its thumbnail. Imported files under `/uploads/legacy/` and the seeded `/uploads/site/logo.webp` are never deleted by admin actions.
- `sharp` is loaded lazily. If the native binary is missing, the site still boots and uploads return a 503 with a clear message. Tune with `SHARP_CONCURRENCY` (default 1) and `SHARP_CACHE_MB` (default 0).

To deploy on Ubuntu:

- Run `npm ci` on the server from the committed `package-lock.json`.
- Never copy `node_modules` from Windows. Never use `--omit=optional`.
- The lockfile must list `@img/sharp-linux-x64` and `@img/sharp-linux-arm64`.
- After `npm run build`, run `npm run media:check:prod`. Deployment is done only when it passes.

## Spam protection (captcha)

Every admin login and public POST form is protected, either by the shared self-hosted captcha in `packages/captcha` (no third-party keys, no limits; install guide in `packages/captcha/INSTALL.md`) or by a third-party service the site already had configured. New sites use the shared captcha: add `captcha:build`, run `node scripts/captcha/add-secret.mjs websites/<domain>`, and give each form its own scope.

- Kept on third-party services: guerrasports (Turnstile, `.env.production`), santamariabouar.com (Google reCAPTCHA, `.env*`).
- antonioscouture.com: `admin-login`, `customer-login`, `customer-register`, `customer-forgot-password`, `contact`, `newsletter`, `product-review`, `chat`.
- re-petroleum.com, belfaystudios.com, bypec-lb.com: `admin-login`, `contact`.
- feed-lb.org: `admin-login`, `contact`, `donate` (pledge form). The footer donate box is a GET link and needs none.
- thronetrading.com: `admin-login`, `contact`, `enquiry` (product page form).
- zadwbarakat.com: `admin-login`, `contact`, `newsletter` (footer, starts solving on first focus). Public wording and the rejection message are Arabic; the admin stays English.
- jahidawehbe.com: `admin-login` only (no public forms, so the public layout does not load the widget).
- bluefieldco: `admin-login`, `contact`, `careers` (CV upload; the check runs after multer and the upload is deleted on failure). `public/js/forms.js` posts the CMS forms itself, so it uses manual mode (`SiteCaptcha.getToken`); rebuild `public/js/script.js` with `npm run js:build` after editing it.
- capitalprogroup.ca: `admin-login`, `contact`, `careers` (the careers endpoint has no form on the site but is protected).
- solutec-lb.com: `admin-login`, `contact`. The unconfigured Google reCAPTCHA (site settings fields, `verifyRecaptcha`, the Google script) was removed.
- emdc.group, emdcconsult: `admin-login` only. Their public contact forms do not submit anywhere yet, so there is nothing to protect until they are wired. Both now load `.env` / `.env.production` through `src/loadEnv.ts`.
- liteweb.info still contains reCAPTCHA code with no keys; it was not part of this change. emedicalinstruments.com is ASP.NET only and out of scope.
- liteweb.info brand colours sampled from `html/favicon.ico`: logo blue `#0080c7`, logo green `#6db23f`. Light-ground text and buttons use `#0075b6` and `#4e7f2d` so they pass WCAG AA.

## Enhancement sequence

R&E Petroleum starts with `cmsSource` = `C:\ai\tests\btb\solu-new`.

After a site is merged:

1. Make CMS enhancements once, on the canonical CMS (the shared core above, in the latest finished site or a dedicated CMS repo).
2. Point `cmsSource` in this playbook's blank config, and in each pending site's config, at the enhanced tree.
3. Each later site starts from that tree, so it inherits the enhancements by reading the variable.
4. To bring an existing site up to date, merge the core layers only (`src/`, `admin/`, `scripts/`) and re-run `npm run cms:sync`. `views/`, `public/scss/_tokens.scss`, and `data/` are not replaced.

Do not recopy `solu-new` for later sites and do not paste enhancements into sites by hand.

## Known R&E Petroleum specifics (reference)

- 30 page rows; `contact-us-footer` feeds offices; home is composed from structured `data/home.json`.
- Logo: only the circular R&E mark from `https://www.re-petroleum.com/images/logo.png`.
- Tokens: primary `#69000a`, secondary `#775a19`, industrial gold `#B08D46`, container `1280px`, section gap `120px`, font Inter, icons Material Symbols.
- Dev port `3040`.
- `mechanical-contracting` has no content, children, or photos in the export, so it imports as a draft.
- The Agencies page uses in-page `#anchors`; the sanitizer keeps `id` on headings, links, `div`, and `span` for that reason.
- Procurement Operations used numbered bold paragraphs and `-` paragraphs; Agencies split one table in two and pointed several company links at the wrong domains. The legacy HTML normalizer fixes both.

## Known Throne Trading specifics (reference)

- Site folder `websites/thronetrading.com/`, dev port `3042`. The workbook is `wwwroot/dbbackup.xls`, and `legacy.localRoot` is `wwwroot`. Remove both settings once `wwwroot` is deleted; assets already downloaded stay in `public/uploads/legacy/`.
- Catalog: 8 categories (`used-safes` is a draft), 144 products, and 7 brands from `PageType` 3 to 9. Product rows whose parent page is missing go to `home-and-offices`. There are 149 legacy redirects.
- Legacy page images are at `/PRV/Images/Pages/Page_{pageId}/{fileName}` (no `Large/` folder). Brand logos are at `/images/public/brands/{slug}.jpg`. Home slides come from `PRV/conf/Slider.config`.
- There is no footer office page (`footerPageKey` is `null`). The single office comes from the seed. The legacy site has no favicon, so it is left empty; set one under Admin > Site Settings.
- Logo: the blue THRONE TRADING S.A.R.L. wordmark (`images/throne-trading.png`). It has an opaque white background, so the footer shows it with an invert filter and `mix-blend-mode: screen`. Product, category, and brand images also have white backgrounds and use `mix-blend-mode: multiply` on tinted cards.
- Tokens: navy `#0b2540`, accent `#1d6fa5`, gold `#c9a14f`, deep navy `#08182a`. Fonts are Outfit for headings and Inter for body text. Icons are Material Symbols.
- Design snapshots (desktop at 1280px and mobile at 390px) for home, category, product, and brand pages are in `websites/thronetrading.com/design/`.

## Known Belfay Studios specifics (reference)

- Site folder `websites/belfaystudios.com/`, dev port `3044`. Built from the Throne Trading core with the catalog layer removed. The workbook is `wwwroot/data.xls`, and `legacy.localRoot` is `wwwroot`. Remove both once `wwwroot` is deleted.
- Structure: a one-page home with anchored sections (`#AboutUs`, `#OurStudios`, `#OurServices`, `#OurTeam`, `#ContactUs`, the same anchors as the legacy site) plus `/blog` and `/blog/<post>`. The blog root is a page of kind `blog` (`blog.rootKey` in `transform.config.json`), and its published children are the posts.
- The legacy pages that fed the home sections (`slogans`, `who-we-are`, `our-studios`, `our-services`, `our-team-and-talents`, `contact-us`, `services`, `how`, and a duplicate post) are listed in `legacy.hiddenPageKeys`. They are imported into `data/home.json` and redirect to their anchors or to `/blog`. Legacy `Blog` and `blog/{PageURL}` URLs redirect to the new slugs.
- Home sections in Admin > Home Page: hero slogans (rotating), about with a stat card, studios quote band, services (up to 12), team (photo, role and a bio shown over the photo on hover, focus or tap), latest posts, and contact (details, map, form).
- Contact: one office (Hazmieh, Beirut) with a map query from the seed. WhatsApp `+961 76 073 760` is a floating button plus links in the drawer, Contact section, footer and post share bar. Change the number under Admin > Site Settings. Instagram and Facebook links come from the seed's `social` settings.
- Logo: the circular red and navy mark (`images/logo-large.png`), shown on a white badge in the dark header and footer. The favicon is the same mark as PNG.
- Tokens: charcoal `#212529` and `#16181c`, orange accent `#f2791c` (text on light backgrounds uses `#b4530a` for contrast), font Roboto, header 64px on mobile and 72px from `lg`, 44px minimum tap targets.
- Design snapshots (1440, 1024, 768, 390 and 360px, the mobile menu, the open team bio and the admin at 390px) are in `websites/belfaystudios.com/design/`.

## Known Bypec specifics (reference)

- Site folder `websites/bypec-lb.com/`, dev port `3046`. Built from the Belfay Studios core with the blog layer removed. The workbook is `wwwroot/wwwroot/data.xls`, and `legacy.localRoot` is `wwwroot/wwwroot`. Remove both once `wwwroot` is deleted.
- Pages: Status 3 rows are the public routes. Stations are children of `/stations` (index page with cards); the legacy `byblos-station` slug became `byblos`. The Jeita station is imported as a draft. The pages that fed the home sections (`not-in-menu`, `who-are-we`, `services-home`, `petroleum-distribution`, `lube-change`) are in `legacy.hiddenPageKeys`. Legacy URLs (`/default.aspx`, `/who-are-we`, `/stations/byblos-station`) are in `data/redirects.json`.
- Home sections in Admin > Home Page: hero tiles, about, fuel price circles, testimonials over the ocean video band (each quote can carry an optional image shown under it), services and a call to action. There is no footer office page (`footerPageKey` is `null`); offices and their map queries come from the seed.
- Fuel prices are stored in `data/fuel-prices.json`. The server fetches the Ministry of Energy and Water page (`#tabFuelsPrice`), validates the parsed table with Zod and saves the prices with the ministry's official date. A failed fetch or an unreadable page keeps the last good prices and shows the error in admin. Admin > Fuel Prices sets per-product overrides, labels, visibility and order, pauses automatic sync, and has a "Check the ministry now" button (CSRF protected). A product with neither an official price nor an override is hidden; the ministry currently publishes 0 for mazout (Gas Oil).
- Fuel sync env keys (in `.env` and `.env.production`):

| Key | Meaning |
| --- | --- |
| `FUEL_PRICES_SYNC_ENABLED` | `false` stops all automatic fetching (admin overrides and "Check the ministry now" still work). Default `true` |
| `FUEL_PRICES_SOURCE_URL` | Ministry page that holds the price table; must be `https`. Default `https://energyandwater.gov.lb/ar/home` |
| `FUEL_PRICES_SYNC_MINUTES` | Minutes between automatic checks, 15 to 1440. Default `180` |

- Logo: the blue, green and red BYPEC wordmark (`images/bypec-logo.svg`), rasterized once at import time to WebP; the favicon is the same mark as a 512px PNG.
- Tokens: logo blue `#2e3192`, green accent `#0e7b3e`, red `#c8151c` (brand red `#ed1c24`), price circle colours `#11759b`, `#a85a00`, `#2e7d32`, `#c0261f`. Fonts are Montserrat for headings and Open Sans for body text; icons are Material Symbols. Header 64px on mobile and 80px on desktop, 44px minimum tap targets.

## Known Jahida Wehbe specifics (reference)

- Site folder `websites/jahidawehbe.com/`, dev port `3048`. An artist site built from the Bypec core: fuel prices, offices, the contact form and inquiries are removed, and the Belfay blog layer is reused for two collections. The workbook is `wwwroot/wwwroot/data.xls`, and `legacy.localRoot` is `wwwroot/wwwroot`. Remove both once `wwwroot` is deleted.
- There is no contact form and no WhatsApp. Visitors reach her only through social links: header icons (Instagram, Facebook, YouTube), every network in the mobile menu, and a footer "social wall". The networks are Instagram, Facebook, YouTube, TikTok, X, Spotify, Anghami, Apple Music and Deezer, edited under Admin > Social Media. Legacy `/contact`, `/home` and `/default.aspx` redirect to `/`.
- Collections: `/news` (page kind `news`, root key `collections.newsRootKey`) and `/events` (kind `events`, shown as "On Stage", root key `collections.eventsRootKey`). Their published children are the entries, edited under Admin > News and Admin > Events. Events carry `eventDate`, `venue` and an optional ticket or source link. Upcoming events (date today or later) are listed soonest first above the paginated archive. Entries emit `MusicEvent` or `NewsArticle` JSON-LD. Legacy press pages that opened with a bare source link import that link as the entry's button.
- Arabic: each page has a `direction` (`auto`, `rtl` or `ltr`). The import sets `rtl` when at least 60% of the letters are Arabic. Page keys and slugs must be ASCII, so Arabic legacy pages use English slugs (`/biography-arabic`, `/news/they-said-about-jahida`, ...). The decoded Arabic legacy paths are in `data/redirects.json`. Labels drop letter spacing and capitals whenever their text resolves to right-to-left, because tracking breaks Arabic letter joining.
- Videos (`/videos`, page kind `videos`, `videos.rootKey`): the channel's public RSS feed (`https://www.youtube.com/feeds/videos.xml?channel_id=…`) is read with no API key. The channel ID is resolved once from `videos.channelHandleUrl` (`UCj_7qetzRZI8sfBGGO4E7CQ`). The feed lists only the 15 newest videos, so each sync merges into `data/videos.json` and never deletes. The four legacy video pages import as hand-added videos and redirect to `/videos`. Admin > Videos changes the channel, pauses sync, runs "Check YouTube now", adds older videos by link (title from YouTube oEmbed), and sets the featured video, order, titles and hidden flags. Removing a channel video only hides it, so the next sync does not bring it back. A failed fetch keeps the library as it is and shows the error in admin and as a "!" badge on the Videos menu item.
- The public player is a click-to-play facade: a YouTube thumbnail (maxres, falling back to hq when YouTube returns its 120px placeholder) loads `youtube-nocookie.com/embed/…` only after a click. Cards switch the video on the stage without reloading the page.
- YouTube sync env keys (in `.env` and `.env.production`):

| Key | Meaning |
| --- | --- |
| `YOUTUBE_SYNC_ENABLED` | `false` stops the background schedule ("Check YouTube now" and adding by link still work). Default `true` |
| `YOUTUBE_SYNC_MINUTES` | Minutes between automatic checks, 15 to 1440. Default `180` |

- Social embeds need no tokens. Instagram is a curated grid: editors paste up to 12 post or reel links, and each is shown in Instagram's own `/embed/` iframe. The section is off until posts are added. There is no Facebook timeline embed (it was removed because the Page plugin rendered poorly); Facebook is reached through the profile link only. The CSP `frame-src` allows youtube, youtube-nocookie, vimeo and instagram.com, and `img-src` allows `https:`.
- Hero slider: `home.hero.slides` (up to 8). Each slide has a photo (WebP, `hero` preset), an optional MP4/WebM video (played muted, with the photo as poster), a focus (left, center or right, for phone crops) and a caption. The hero also stores `textSide` (right, left or bottom from tablet width up) and `interval` (3 to 30 seconds per photo). Video slides advance when the video ends. Rotation pauses off screen and in hidden tabs, starts paused for reduced-motion visitors, and always has a pause button and progress dots. The seed imports six legacy photos: `images/slides/jahida-wehbe-1..3.jpg` and `Content/images/Jahida-Wehbe-1, -4, -5.jpg`. Older single-image hero data is migrated to one slide when read.
- Upcoming events: the home section `upcoming` appears under the hero only while an event is dated today or later (UTC date). It shows poster cards with weekday, venue and ticket button, and the hero shows a "Next concert" link. The day after its date an event moves to the past list by itself. While `upcoming` is on, the On Stage home section (`events`, labelled "Past Performances" in admin) lists past events only. `/events` always shows an "Upcoming" block (with an empty note when there are none) above "Past performances".
- Home sections in Admin > Home Page: the hero slider, upcoming events, latest videos (stage plus rail), about (excerpt of the biography with a framed photo), the "They said" quotes carousel (seven quotes parsed from legacy page 62, with a background photo), On Stage, and News. Below them comes the Instagram grid from Admin > Social Media.
- Logo: the white JW monogram cropped from `Content/images/jahida-logo.png` (white on transparent, shown as-is on the dark site and on a dark disc in the admin header). The favicon is cropped from her portrait (`docs/Jahida.jpg`, `faviconCrop` in the seed), because the white mark disappears on light browser tabs.
- Tokens: background `#0d0b0a`, raised surfaces `#15110f` and `#1c1714`, cream text `#f3ece2`, muted `#b5a898`, gold `#c9a26b` (admin primary as well), wine glow `#6e2a2a`. Fonts are Cormorant Garamond for display, Jost for body text and Amiri for Arabic. Icons are an inline SVG sprite (`views/partials/icons.ejs`), and RTL mirroring uses `.icon-flip` and `.icon-mirror`. The header is 76px, transparent over the home hero and solid once the page scrolls.
- Design snapshots (home at 1440, 768 and 390px; the open mobile menu; biography in English and Arabic; videos; events; news; event and news entries; 404) are in `websites/jahidawehbe.com/design/`.

## Known FEED Lebanon specifics (reference)

- Site folder `websites/feed-lb.org/`, dev port `3052`, server folder `/www/wwwroot/feed-lb.org`, aaPanel project `feedlb`. Built from the Bypec core with fuel prices, testimonials and services removed, and the Jahida Wehbe news layer ported for `/news`. The workbook is `wwwroot/wwwroot/feed.xls`, and `legacy.localRoot` is `wwwroot/wwwroot`. The legacy copy is ignored by git (155 MB); remove both settings once `wwwroot` is deleted.
- Pages: Status 3 rows are public. A parent with Status 3 or empty content imports as a section (card index). Initiatives shows "Past Initiatives" (`archives`) as a grouped card grid. Children of `our-partners` are partner rows, not pages: they are written once to `data/partners.json` (an existing file is kept) and managed under Admin > Partners with the `logo` preset. The checkout pages are in `legacy.hiddenPageKeys` and redirect to `/donations`. Legacy `_1` slugs and `/default.aspx` are in `data/redirects.json`; mixed-case URLs such as `/Products` reach the lowercase page through the key lookup fallback.
- Special page kinds come from `transform.config.json` `legacy`: `contactPageKey` (`contact-us`), `newsPageKey` (`news`), `donationsPageKey` (`donations`), `partnersPageKey` (`our-partners`) and `productsPageKey` (`products`). Product pages show an "Order / enquire" button that opens the contact form with `?product=<id>`; the product id travels in a hidden field and is checked against the published products.
- Donations: no online card payment. `/donations` is a pledge form (amount, USD or LBP, one-time or monthly, cause, contact details) posted to `/donate` with same-origin and rate-limit checks. Pledges are stored as inquiries with `type: "donation"`, send the usual notification mail with a pledge subject, and are filtered under Admin > Inquiries. Preset amounts, causes, bank details and the thank-you text are edited in Site Settings > Donations. The legacy site had no bank details, so the page shows the office phone and email until they are added. The footer "Make a donation" box is a GET form that prefills the amount (`?amount=`).
- Home sections in Admin > Home Page: hero slider (four slides from `PRV/conf/Slider.config`, `slide` preset), Our Programs, About FEED and Executive Team (each lists the children of a chosen page), Latest News, Partners (logo strip) and a Donate banner over the legacy family photo.
- Logo: `images/logo.png` converted to WebP. The legacy `favicon.ico` is only 16px and sharp cannot read ICO, so the favicon is made from `images/icons/ms-icon-310x310.png` (512px PNG).
- Tokens: primary green `#076532`, dark `#054a24`, secondary `#298754`, leaf highlight `#5fb37f`, donate orange `#b5471b`. Font Open Sans; icons are Material Symbols. Sticky white header (68px on mobile, 88px on desktop) with dropdown submenus and a Donate button, mobile drawer, dark four-column footer, 44px minimum tap targets.

## Known OCEANAIR specifics (reference)

- Site folder `websites/oceanair-leb.com/`. **CMS live** on shared TypeScript stack, themed from `proposals/revised/` (client Option 3 + 30 Nov meeting notes). Dev/deploy port **3104**; `transform.config.json` legacy URL `https://www.oceanair-leb.com/`. Seed content in `data/` (pages, menus, home, settings, offices, redirects). Regenerate baseline with `node scripts/write-seed-data.mjs` if needed.
- WWA proxy: `/api/schedule/*` and `/api/tracking/*` (see site `src/services/wwaService.ts`); same credentials as LiteWeb proposal proxy, in site `.env` / `.env.production` only. Intro video YouTube `ioJ2m-B_T3s`; no sailingschedule.com iframe.
- Brand tokens in `public/scss/_tokens.scss` from `docs/feedback-12-21-2026/OAC LOGO.png`: blue `#0873BA`, yellow `#FAE80C`, navy `#062A46`. Contact published address: Beirut Port Logistics Free Zone, lot L2.
- Legacy `.htm` paths mapped in `data/redirects.json`. Slider and page art under `public/uploads/` (WebP + thumbs).

## Known Beit Sitteh specifics (reference)

- Site folder `websites/beitsitteh.com/`. New Arabic-first resto-café CMS copied from Oceanair, with WWA, memberships and intro video removed. Dev/deploy port **3106**. No legacy site; brand files and the printed menu PDF live in `docs/`. Seed with `npm run prepare:brand`, `npm run seed:content`, `npm run seed:menu`, and `npm run seed:admin`.
- Public site is RTL. English sits under Arabic on headings, home copy and menu names. Food menu data is `data/menu.json` (Admin > Food Menu), transcribed from `docs/Beit sitteh menu.pdf`. Dish photos stay empty until a real plate photo is uploaded.
- Tokens sampled from `docs/Beit Sitteh logo variations-02.png`: burgundy `#641117`, sage `#258467` (deepened to `#1d6b53` for text and buttons). Fonts: Noto Naskh Arabic and Readex Pro, self-hosted. Contact: Al Sa7a, Dekwaneh; phones `81 774 010` and `70 937 043`.

## Known zadwbarakat specifics (reference)

- Site folder `websites/zadwbarakat.com/`, dev port `3054`, server folder `/www/wwwroot/zadwbarakat.com`, aaPanel project `zadwbarakat`. Scaffolded from the FEED Lebanon core with its donation, partner and product modules removed. The site is Arabic and right-to-left by default; there is no workbook. `legacy.localRoot` is `wwwroot/wwwroot` (ignored by git); remove it once `wwwroot` is deleted.
- Content comes from a crawl, not a workbook. `npm run crawl:legacy` walks the live site politely (2 requests at a time, 400 ms apart, retries on 5xx), caches raw HTML in `content/crawl-cache/` (ignored by git, so reruns work offline; `--refresh` re-fetches) and writes `content/crawl/pages.json` plus a coverage report. `npm run import:legacy -- --force` builds the data files, then `npm run download:assets` converts the media.
- `download:assets` reads only the local `wwwroot` copy and never fetches from the live site. Files missing from the copy (68 on the last run) are listed in its summary, and their references are removed from articles. Wrappers left empty by a removed image (`<a>`, `<div>`, `<p>`) are cleaned up as well. Images that legacy pages embedded as `data:` URIs are saved under the crawl output and referenced with the `/__inline/` prefix in `data/asset-manifest.json`.
- Legacy breakage: 118 legacy pages return HTTP 500 on the live site. 9 of them redirect to a working copy with the same title; the other 109 are skipped and listed in `content/crawl/import-report.json`. Legacy hashtags were mostly junk (page names and counters), so they are not imported as tags.
- Data shape: one JSON file per article in `data/articles/` (2,350), cached in memory by `articlesRepository`; 10 sections; 1,105 books from `downloads/public/books.xml`; 99 hymns (MP3 files stored unchanged, 30 MB cap); 2 photo albums; 5 YouTube videos. The legacy purchases page (مشتريات) was empty, so `/مشتريات` shows an empty state until items are added in admin.
- URLs keep Arabic segments (`/أضواء/<slug>`). Paths are decoded and NFC-normalized on both sides, so legacy links that order shadda and short vowels differently still match. `data/redirects.json` holds 69 legacy paths (for example `/الرعية/أضواء`, `/taratil`, `/default.aspx`), each answered with a 301 to a 200.
- Hub pages (تنشئة روحية, سؤال وجواب, ميديا) have no body of their own; they list the sections and pages linked under them in the main menu, so editing the menu changes the hub.
- Dates: the legacy site published no dates. Imported articles, albums and videos get a sort date from the legacy order and `dateKnown: false`, so no date is shown until an editor sets one.
- Direction: articles, pages and videos have `direction` (`auto`, `rtl` or `ltr`); `auto` detects it from the text (under 40% Arabic letters means `ltr`, with `lang` guessed as `fr` or `en`). Legacy content forces `dir="rtl"` on every paragraph, so blocks marked against the page's direction render as `dir="auto"`. This lets French articles read left to right while French paragraphs inside Arabic articles still work.
- Search: MiniSearch over articles, books, hymns, albums, videos and pages, with Arabic folding (tashkeel removed; hamza forms, alef maqsura and taa marbuta unified), so "الصلاه" finds "الصلاة". The index (about 3,500 documents) builds asynchronously in chunks at startup (10–80 s depending on load) and updates live on admin saves; folded terms are memoised. `/search` is the results page and `/api/search/suggest` feeds the header panel (6 suggestions, 250 ms debounce). The library and hymn filters reuse the same index. Counts use Arabic plural forms (`arabicCount`, `Intl.PluralRules('ar')`).
- Forms: contact messages are stored in `data/submissions.json` and emailed when `SMTP_HOST` is set; newsletter sign-ups go to `data/subscribers.json`. Both files are ignored by git.
- Logo: a 389×95 opaque wordmark (teal banner with the site name in white and a round emblem on white). The header and footer do not show it; they show the round emblem (`settings.emblem`, `/uploads/site/emblem.webp`), which the importer converts from the legacy `images/markaz-logo.svg` (the same emblem as vector art, so it stays sharp; seed field `emblemSource`). It sits in a white badge next to the site name as live white text. Editors can replace the emblem under Admin > Settings. The full logo stays in the admin and is the fallback when no emblem is set.
- Tokens, sampled from the logo: banner teal `#008397`, aqua `#68c8c8`, brown `#543c24`. `$teal` is `#007d90` (the logo teal deepened slightly so white text passes AA), `$teal-dark` `#006b7b`, `$teal-deep` `#004d59` (footer and hymn player), ink `#182426`, cool paper `#f6f9f9`, white surfaces. The header is teal and the footer deep teal. Fonts are Noto Naskh Arabic for reading text and Readex Pro for headings and UI, both self-hosted woff2 with Arabic and Latin subsets. Icons are an inline SVG sprite with `.icon-flip` for RTL. The 80px sticky header is wider than the page content (1360px) and shows the full menu from 1280px (`$bp-nav`, mirrored in `site.js`), with a drawer below that. The site name sits on one line in the header from 1340px (`$bp-xl`) and wraps to two balanced lines below it; the footer always uses two lines. The hymn player is a sticky bottom bar whose queue continues across list pages.
- Home: it opens with the أضواء hero, as on the legacy site. The five newest أضواء articles crossfade every 7 seconds over their full-size image (a light black shade behind the text only, so the photos keep their own colours), with numbered tabs (dots on phones), arrow-key and swipe navigation, and a pause button. Rotation pauses on hover, on focus and in hidden tabs, and starts paused for reduced-motion visitors. Without JavaScript the tabs are plain links to the articles. Search lives only in the header panel; the home page has no search box (`.home-search` remains for the 404 page).
- Design snapshots (home, a section, an Arabic and a French article, library, hymns and search, at 1440 and 390px) are in `websites/zadwbarakat.com/design/`.

## Known brochure quartet (Helena, Khalaf, Mek, Wadihco)

Four small static backups under `websites/<domain>/` with a gitignored zip and `wwwroot/`. Scaffolded from the Belfay Studios core (no catalog, no fuel prices). Content is written into `data/*.json` from the HTML (no workbook). Images go through `imageProcessingService` into `/uploads/`. Captcha scopes: `admin-login`, `contact`.

| Site | Port | aaPanel | Notes |
| --- | --- | --- | --- |
| `drhelenarahme.com` | 3056 | `drhelenarahme` | Splash home from `background.jpg`; Badaro + Jounieh offices; Instagram; `/contact` form. Tokens from splash peach `#efdacc` → primary `#6b5344`. |
| `khalafcanonlaw.com` | 3058 | `khalafcanonlaw` | One-page home (portrait, six practice cards, contact). Dbayeh office map `33.9302222,35.5910556`. In The Press = blog at `/press`. Instagram `dr.habibkhalaf`. Logo red/gold → primary `#8b2e2e`, accent `#b89a2e`. |
| `mekbeirut.com` | 3060 | `mekbeirut` | One-page woodwork site; work gallery from page `our-work`; Achrafieh office + WhatsApp. Logo greyscale; wood primary `#5c4330` from project photos. |
| `wadihco.com` | 3062 | `wadihco` | Quieter multi-page redesign (About, Products + children, Partners, Media, Careers, Contact). Shop now → drinks4lessonline.com. Legacy `.php`/`.htm` redirects. Logo charcoal `#231f20`. |

## Known ID Branding specifics

- Site folder `websites/idbrandingandadvertising.com/`, dev port `3064`, aaPanel project `idbranding`. Scaffolded from the Wadihco brochure core. No workbook: `npm run import:id` fetches the live Adobe Edge HTML and portfolio folders (IPv4-first), writes CMS JSON, and converts images to WebP. The Edge splash and the injected `zdjz.pages.dev` script are not imported.
- Pages: Home, About, Work (six gallery children: Concepts, Drop Cards, Calendars, Booth & Events, Brochures & Flyers, Posters & Roll Ups), Clients (17 boards), Contact. One Zalka office. Captcha scopes `admin-login`, `contact`.
- Legacy redirects: `/index.html`, `/menu.html`, `/aboutus.html`, `/contact.html`, `/clients.html`, `/work.html`, and each portfolio HTML file.
- Logo: `assets/id.png`. Tokens: charcoal primary `#231f20`, magenta sample `#a8178c` (deepened `#7d1169` for AA), yellow `#f5c518`. Fonts Syne and Manrope.
- Design snapshots (home, work gallery, about, contact at 1440 and 390px) are in `websites/idbrandingandadvertising.com/design/`.

## Known Someco International specifics

- Site folder `websites/somecointernational.com/`, dev port `3066`, aaPanel project `someco`. Scaffolded from the ID Branding brochure core. Content comes from the .NET Core LiteWeb rebuild: MySQL dump `legacy/db/db` and `legacy/.../wwwroot` via `npm run import:legacy` (`scripts/import-someco.ts`). The older WebForms live site is not the design source. The `legacy/` tree is gitignored.
- Public design keeps the rebuild’s Bootstrap 4 / Owl template (`public/css/legacy-style.css`). The LiteWeb admin is replaced by the shared CMS admin.
- Pages: About, nested Products (construction / industrial / agriculture), News, Services, Contact, Feedback. Home uses Admin > Home Page (slides, Who We Are, clients carousel from the home page gallery). Captcha scopes `admin-login`, `contact`, `feedback`.
- One Dora / Medawar office. Logo from `wwwroot/images/someco-international-logo.png`. Tokens: brand blue `#006090`, accent `#0099e6`, silver `#b8c0c8`. Fonts K2D and Niramit (self-hosted).

## Known Event Staging Professionals specifics

- Site folder `websites/eventstagingpro.com/`, dev port `3074`, aaPanel project `eventstagingpro`. Scaffolded from the Someco International CMS. Content comes from the LiteWeb workbook `legacy/bk.xls` and the template tree `legacy/_Templates` via `npm run import:legacy` (`scripts/import-esp.ts`). The `legacy/` tree is gitignored.
- Public design keeps the legacy skin (`public/skins/site.min.css`, slick, swiper, cubeportfolio). The LiteWeb admin is replaced by the shared CMS admin.
- Pages: About, What we do, Products (a normal section, not a catalog), Media Gallery, News & Events, Contact. Home uses Admin > Home Page (four slides from `Slider.ascx`, about excerpt, latest three news posts, photo and video tabs). Photo albums are `/media-gallery/photos/:key`. Videos are `/media-gallery/videos/:key`. Captcha scopes `admin-login`, `contact`.
- One Bsous office, near Al Sayde Church. Logo from `legacy/_Templates/images/logo.png`. Tokens: black `#000000`, logo red `#fe0203`, deepened accent `#c40002`. Public type stays Open Sans from the legacy skin.

## Known Carmel Saint Joseph specifics

- Site folder `websites/carmelsaintjoseph.com/`, local/dev port `3094`, live site `https://www.carmelsaintjoseph.edu.lb` on port `3096` (`/www/wwwroot/carmelsaintjoseph.edu.lb`), aaPanel project `carmelsaintjoseph`. Scaffolded from the Event Staging Professionals CMS. Same LiteWeb family as zadwbarakat.com; content stays on JSON (one `pages.json`, albums in `albums.json`). The SQL Server `.bak` is an import source only (`npm run export:bak` → `content/bak-export.json`, then `npm run import:legacy` via `scripts/import-carmel.ts`). `wwwroot/` is gitignored (~1 GB).
- Public design keeps the legacy Carmel skin (`public/skins/site.min.css`, Bootstrap 4.1, Font Awesome Pro, cubeportfolio). Home uses Admin > Home Page (slides from `Slider.config`, Mot de la Directrice, Historique et Mission, three tiles, marquee, Fundahope banner, latest actualités, Visite Virtuelle teaser). Pronote stays an external link. Card donations are not rebuilt (legacy CyberSource test checkout); the Fundahope appeal stays.
- Actualités are children of `/actualites` with `/actualites/:year` and `/actualites/:year/:month` archives. Albums: `/nos-albums/:key` and `/visite-virtuelle/:key` (`album.section`). Contact is `/contactez-nous` (map, no form). Captcha scopes: `admin-login`.
- One Mechref / Damour office. Logo from `images/college-du-carmel-saint-joseph.svg`. Tokens: brown `#623D19`, orange `#F26725`. Public type is Roboto.

## Port ledger

- [docs/ports.json](ports.json) records assigned ports from Carmel upward and the next free port. Step is always `2`. After assigning a port, set `next` to that port plus `step`.
- Carmel: local `3094`, deploy `3096`. Vektor & PI: `3098` (local and deploy). finance.alainhaddad.com: `3100`. R&E India: `3102` (local and deploy). Oceanair: `3104`. Beit Sitteh: `3106`. Next: `3108`.

## Known Vektor & PI specifics

- Site folder `websites/vektorandpi.com/`, local and deploy port `3098`, server folder `/www/wwwroot/vektorandpi.com`, aaPanel project `vektorandpi`. Scaffolded from the Carmel Saint Joseph CMS. Content from the LiteWeb `.bak` (`npm run export:bak` → `content/bak-export.json`, then `npm run import:legacy` via `scripts/import-vektor.ts`). Legacy tree is `app/` (gitignored; `app.zip` too).
- Public design keeps the legacy Vektor skin (`public/skins/site.min.css`, Bootstrap 4.4, Font Awesome Pro 5.8.2, Gotham, cubeportfolio on Our Presence). Home is the CMS page `home` (not Carmel’s section builder). Menu: Our Model, Our Services, Our Presence, About Us, Reach Us. Five navigation dots mirror the menu; on home every dot is black.
- Our Presence loads Gallery / Testimonials / Clients popups from the page images of hidden pages `galleries`, `testimonials`, and `clients`. Reach Us embeds Google Maps (`settings.googleMapsApiKey`, marker `33.856589,35.535963`); no public contact form. Captcha scopes: `admin-login`.
- One Beirut office. Logo from `images/vektor-and-pi.png`. Tokens: black `#231f20` (sample `#201820`). Public type is Gotham.

## Known R&E India specifics

- Site folder `websites/reindiaglobal.com/`, local and deploy port `3102`, server folder `/www/wwwroot/reindiaglobal.com`, aaPanel project `reindiaglobal`. The CMS engine was copied from `websites/thronetrading.com`; the public theme is new and follows the Stitch export in `docs/design` (tokens from `docs/design/modern_industrial_nexus/DESIGN.md`). Nothing of the Throne theme is reused.
- Content comes from `docs/R&E Website 14.11.pdf`, not a legacy site. `npm run import:pdf` reads it with pdfjs and writes `data/*.json`: About Us, 18 industry pages under `/industries`, 6 solution categories and 21 solution types (products) with HTML descriptions, plus the home model, menus and settings. Re-run with `-- --force` to overwrite. Site copy the PDF does not hold (home headings, CTA text, icons, menus) lives in `content/seed.json`. Photos in `content/source-images/` take priority over PDF photos; `hero.jpg` is a generated image (no photo for it in the PDF).
- Category photos are the six PDF photos converted to WebP (4:3 card preset). Solution types use their category photo until a product image is added in Admin.
- The PDF has no contact details, brands, SKUs or statistics, so none are shown: offices are empty, `settings.contactEmail` is optional, brands are not exposed (no public brand pages, no Brands item in Admin). Add offices and contact details in Admin when the client supplies them.
- One header and one menu. Menu `main`: Home, About, Industries, Products, Contact, with a "Get a Quote" button. Menu `footer`: About Us, Industries, Products, Get a Quote, Contact Us. No account, cart, top bar, mega menu or mobile tab bar; one drawer below 1024px.
- Screens: home from `re_india_industrial_solutions_home`, `/products` from `equipment_categories`, a category page from `industrial_valves_catalog`, `/get-a-quote` from `get_a_quote`. `re_india_home` and `valves_catalog` are unused alternates. The Stitch hero search box and SKU facts were not built because there is no search or SKU data.
- Quote flow: `POST /quote` (captcha scope `quote`, optional `category` slug, stored as topic "Quote request: <category>"). Contact flow: `POST /contact` (scope `contact`). Admin login uses scope `admin-login`.
- Tokens (no logo file yet, so the Stitch palette is the source): navy `#0a1d37`, near-black `#00030a`, safety orange `#fe5e1e`, button orange `#ab3600` (white text 6.4:1; white on `#fe5e1e` is only 3.1:1, so that orange carries dark text). Fonts: Hanken Grotesk, Inter, JetBrains Mono (self-hosted in `public/fonts/` by `npm run fonts:build`); icons are Material Symbols.
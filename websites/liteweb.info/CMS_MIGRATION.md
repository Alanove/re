# LiteWeb CMS migration notes

## Dynamic vs static rendering (`scripts/lib/site-renderer.cjs`)

The `scripts/` folder has its own `package.json` with `"type": "commonjs"` so legacy generators and the runtime renderer keep working while the site root stays ESM.

| Route | Body source | Chrome / SEO |
|-------|-------------|--------------|
| `blog.html`, `blog-*.html` | `data/blog.json` (published posts, sorted by `dateIso`) | `scripts/layout.js` + `scripts/seo.js` on every request |
| `portfolio.html` | `data/portfolio.json` (sites, categories, UI strings) + i18n `portfolioPage` meta | Same layout/SEO |
| Home, services, products, pricing, contact, project, 404, product detail pages (most) | **Fallback:** inner HTML extracted from existing `html/` or `html/ar/` files | Fresh layout/SEO; titles/descriptions from `data/pages.json` when a section exists |
| `product-company-website.html`, `product-ai-agents.html` | **Fallback only** (no matching `pages.json` key yet) | Same as above |

Admin saves of blog and portfolio call `clearCache()` so the next public request reloads JSON.

Local admin: `npm run seed:admin` then open `/admin/login` (Dev login in development).

Dev server: `npm run dev` on port 3041.

## Admin routes

- `/admin/login`, `/admin/dashboard`
- `/admin/pages` — edit `pages.json` sections as JSON
- `/admin/blog` — CRUD on `data/blog.json` posts
- `/admin/portfolio` — CRUD on `data/portfolio.json` sites
- `/admin/inquiries` — `data/inquiries.json`
- `/admin/site-settings`, `/admin/users`, media upload API

## Typecheck / build

Run from `websites/liteweb.info/`:

```bash
npm ci
npm run json-backup:build
npm run editor:build
npm run captcha:build
npm run table-sort:build
npm run typecheck
```

Vendor packages must be built before `tsc` because `jsonFileStore` imports `src/vendor/json-backup/writeJsonFileSync.js`.
# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are business owners and operators who need software: a first company website, a shop, a listings platform, or an internal system such as ERP, accounting, hospital, or compound operations. They arrive on the public marketing site, often on a phone, to decide whether LiteWeb can build what they need at a budget that fits, then start a project or make contact.

Secondary users are the same visitors reading in Arabic. Editors also use the LiteWeb admin to change public copy, portfolio, blog, and inquiries. Admin is out of scope for the current design trial.

## Product Purpose

LiteWeb designs and builds websites, shops, and internal systems, from a focused one-page site to multi-tenant applications. The public site exists to make that offer clear, show real work, and convert a visitor into a project inquiry. Success is a qualified start-a-project or contact submission, not a content destination by itself.

## Positioning

LiteWeb presents itself as a software studio, not a template shop. Visitors talk to the people writing the software, and they keep the code after delivery. Work is sized to how the business already operates, from a small site to custom systems, rather than a boxed product with unused modules.

## Operating Context

The public site is bilingual English and Arabic, with Arabic as RTL. Public routes include home, about, products and product detail, services, portfolio, blog, pricing, contact, and start-a-project. Copy, portfolio, and blog are CMS-managed. Local development runs from `websites/liteweb.info` on port 3041. Production is `https://www.liteweb.info`. Contact is `hello@liteweb.info` and `+96176653348`.

## Capabilities and Constraints

- Public marketing site plus admin for pages, home sections, menus, blog, portfolio, inquiries, media, and settings.
- English and Arabic with language switching; Arabic uses IBM Plex Sans Arabic.
- Raster images follow the shared CMS WebP media pipeline.
- JSON content saves go through the site JSON backup writer.
- Public repair work follows `REPAIR-PLAN.md`. Do not deploy unless asked. Admin stays out of scope except brand tokens that must stay in step with the public site.
- Homepage stats (`20+` years, `200+` projects, `99%` satisfaction, `24/7` support) and the about-page `99.9%` reliability badge are published claims. Do not invent additional metrics, testimonials, or pricing.
- Starting prices on the pricing page are published; custom quotes follow discovery. Do not fabricate prices.

## Brand Commitments

- Name: LiteWeb. Wordmark is typeset as `Lite` in the primary blue and `Web` in navy, not a separate logo image file.
- Voice on the current site is plain and practical: budget, ownership of code, senior engineers, no bait-and-switch.
- Favicon is `html/favicon.ico`.
- Confirmed contact and social: email, phone/WhatsApp, Facebook `https://www.facebook.com/liteweb`.

## Evidence on Hand

- Live site and local CMS content in `data/home.json`, `data/pages.json`, `data/portfolio.json`, `data/blog.json`, and `data/settings.json`.
- Portfolio screenshots under `html/images/portfolio/`.
- Blog case material, including Antonios Couture, under `html/images/blog/`.
- Product and hero photography under `html/images/`.
- Do not fabricate client quotes, awards, or case-study numbers that are not already in these files.

## Product Principles

- Make the offer and the next step obvious: start a project or contact LiteWeb.
- Speak to budget and scale without talking down to either a first website or a large system.
- Keep English and Arabic equally usable, including RTL layout.
- Preserve real portfolio and blog evidence; do not replace it with invented proof.
- Prefer maintainable CMS-backed content over one-off page hacks.

## Accessibility & Inclusion

Public pages already ship a skip link, bilingual `lang`/`dir`, and visible focus styles. Future work should keep WCAG AA contrast, keyboard access, and RTL behavior. No additional accessibility standard was confirmed beyond that.

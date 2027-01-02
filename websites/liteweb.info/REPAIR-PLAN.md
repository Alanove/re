# LiteWeb public-site repair plan

Target: **liteweb.info** only. Keep the incumbent Corporate Precision look for this pass. A new visual direction waits until every repair step below is ticked.

How to use this file: after a step is finished and verified, change its box from `[ ]` to `[x]`. Do not start the next step until the current one is ticked.

Review evidence: critique 19/36, audit 12/20. Contrast, tablet chrome, language placement, selected work, and the starting price come before any restyle.

> Rolled back to step 2 at the owner's request. The discounted price line under the hero and the WebP hero file were kept.
## Steps

- [x] **0. Write this plan** — save the repair sequence in `REPAIR-PLAN.md` so progress stays visible if the work is interrupted.
- [x] **1. Polish contrast** — sample the favicon, then deepen logo blue and green on light grounds so buttons, nav, eyebrows, stats, highlights, and icons pass WCAG AA. Keep sampled `#0080c7` and `#6db23f` as brand reference; use `#0075b6` and `#4e7f2d` for light-ground text and fills. Files: public SCSS tokens and usages, compiled CSS, `DESIGN.md`.
- [x] **2. Adapt chrome** — keep the hamburger until nav plus Start a Project fit; stop WhatsApp covering the drawer CTA; enlarge chrome tap targets. Command: `/impeccable adapt`.
- [ ] **3. Layout homepage proof** — render selected work (Antonios Couture, GWIP) before the catalog; shorten the homepage product set; put the published starting price near the hero. Command: `/impeccable layout`.
- [ ] **4. Harden bilingual chrome and product URLs** — put EN / عربي in the header and drawer; keep Arabic stats as `20+` / `200+`; give Company Website and AI Agents real destinations. Command: `/impeccable harden`.
- [ ] **5. Typeset Arabic** — load IBM Plex Sans Arabic and fix Arabic tracking. Command: `/impeccable typeset`.
- [ ] **6. Clarify copy conflicts** — align support hours, FAQ decision questions, and the page title with published facts. Command: `/impeccable clarify`. Ask before changing claims.
- [ ] **7. Optimize media** — convert the stretched JPEG hero through the WebP pipeline, then run `npm run media:check`. Command: `/impeccable optimize`.
- [ ] **8. Final polish** — walk homepage, header, footer, EN and AR after the repairs. Command: `/impeccable polish`.

## Later, after the repairs

- [ ] **New visual direction** — only after steps 1–8. Keep the wordmark, EN/AR, CMS copy, and real portfolio evidence. Sample the palette from the logo.

## Out of scope for this plan

- Deploy
- Admin UI, except token files that must stay in step with the public brand
- Invented prices, stats, testimonials, or case-study numbers
- Editing the old static-site `PLAN.md`

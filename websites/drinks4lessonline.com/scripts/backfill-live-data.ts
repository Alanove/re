/**
 * Phase 1 idempotent backfill: syncs missing live WordPress/WooCommerce data
 * (exact 15 featured products, live 3-4/5-9/10+ Buy More Pay Less tiers,
 * pa_country, pa_fabrication, product tags, Yoast SEO, 3 blog posts,
 * clean policy/FAQ pages, unified Zouk Mosbeh & Sahel Alma pickup stores,
 * Whish Money config, customer phone/DOB, and order subtotals) from the local
 * `drinks` WP database into `drinks4less`.
 */
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), `.env.${process.env.NODE_ENV || 'development'}`) });

import { db } from '../src/config/database';
import { ensureStoreColumns } from '../src/utils/storeColumns';

const LIVE_BMPL_TIERS = [
  { from: 3, to: 4, type: 'percent', value: 2 },
  { from: 5, to: 9, type: 'percent', value: 5 },
  { from: 10, to: null, type: 'percent', value: 7 }
];

const EXCLUDED_BMPL_CATS = new Set(['cigarettes', 'shisha', 'cigars', 'gifts']);
const PICKUP_MAP_URL = 'https://www.google.com/maps/d/u/0/edit?mid=1xGGZo-R88jfIzy8jI2l7eDmMe2qFVjQ&usp=sharing';

function stripWpShortcodes(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<!--\s*\/?wp:[^>]*-->/g, '')
    .replace(/\[\/?(?:vc_|woodmart_)[^\]]*\]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function normalizeLabel(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^hand[- ]?made$/i.test(s)) return 'Hand-made';
  if (/^machine[- ]?made$/i.test(s)) return 'Machine-made';
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

async function upsertSiteSetting(key: string, value: string, type = 'string'): Promise<void> {
  await db.query(
    `INSERT INTO site_settings (setting_key, setting_value, setting_type, updated_at)
     VALUES (?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), setting_type = VALUES(setting_type), updated_at = NOW()`,
    [key, value, type]
  );
}

async function ensureSettingIfMissing(key: string, value: string, type = 'string'): Promise<void> {
  const [rows] = await db.query<any>('SELECT id FROM site_settings WHERE setting_key = ?', [key]);
  if (!rows.length) {
    await upsertSiteSetting(key, value, type);
  }
}

async function run(): Promise<void> {
  await ensureStoreColumns();
  console.log('[backfill] Schema columns & page_tags tables ensured.');

  // 1. Check if local `drinks` WP database is accessible
  let hasWpDb = false;
  try {
    await db.query('SELECT 1 FROM drinks.wp_posts LIMIT 1');
    hasWpDb = true;
  } catch {
    console.warn('[backfill] Local `drinks` WP database not found; skipping WP-dependent steps.');
  }

  // 2. Ensure `blog` & `news` page tags exist
  for (const tag of [
    { name: 'Blog', slug: 'blog' },
    { name: 'News', slug: 'news' }
  ]) {
    await db.query(
      `INSERT IGNORE INTO page_tags (name, slug) VALUES (?, ?)`,
      [tag.name, tag.slug]
    );
  }
  const [tagRows] = await db.query<any>(`SELECT id, slug FROM page_tags WHERE slug IN ('blog', 'news')`);
  const tagMap = new Map<string, number>();
  for (const t of tagRows) tagMap.set(t.slug, t.id);

  if (hasWpDb) {
    // 3. Exact 15 live Featured Products
    const [wpFeatured] = await db.query<any>(`
      SELECT p.post_name AS slug,
             MAX(CASE WHEN pm.meta_key = '_sku' THEN pm.meta_value END) AS sku
      FROM drinks.wp_posts p
      JOIN drinks.wp_term_relationships tr ON tr.object_id = p.ID
      JOIN drinks.wp_term_taxonomy tt ON tt.term_taxonomy_id = tr.term_taxonomy_id AND tt.taxonomy = 'product_visibility'
      JOIN drinks.wp_terms t ON t.term_id = tt.term_id AND t.slug = 'featured'
      LEFT JOIN drinks.wp_postmeta pm ON pm.post_id = p.ID AND pm.meta_key = '_sku'
      WHERE p.post_type = 'product' AND p.post_status = 'publish'
      GROUP BY p.ID
    `);
    await db.query('UPDATE products SET is_featured = 0');
    let featMatched = 0;
    for (const row of wpFeatured) {
      const [res] = await db.query<any>(
        `UPDATE products SET is_featured = 1
         WHERE (sku IS NOT NULL AND sku != '' AND sku = ?) OR slug = ?`,
        [row.sku || '__none__', row.slug || '__none__']
      );
      if ((res as any).affectedRows > 0) featMatched += 1;
    }
    console.log(`[backfill] Featured products updated: ${featMatched}/${wpFeatured.length}`);

    // 4. Buy More Pay Less (`volume_tiers`) — live Rule #17666 (3-4: 2%, 5-9: 5%, 10+: 7%)
    const [wpBmpl] = await db.query<any>(`
      SELECT p.ID, p.post_name AS slug,
             MAX(CASE WHEN pm.meta_key = '_sku' THEN pm.meta_value END) AS sku,
             GROUP_CONCAT(DISTINCT CASE WHEN tt.taxonomy = 'product_cat' THEN t.slug END) AS cats
      FROM drinks.wp_posts p
      JOIN drinks.wp_term_relationships tr0 ON tr0.object_id = p.ID
      JOIN drinks.wp_term_taxonomy tt0 ON tt0.term_taxonomy_id = tr0.term_taxonomy_id AND tt0.taxonomy = 'product_tag'
      JOIN drinks.wp_terms t0 ON t0.term_id = tt0.term_id AND t0.slug = 'buy-more-pay-less'
      LEFT JOIN drinks.wp_postmeta pm ON pm.post_id = p.ID AND pm.meta_key = '_sku'
      LEFT JOIN drinks.wp_term_relationships tr ON tr.object_id = p.ID
      LEFT JOIN drinks.wp_term_taxonomy tt ON tt.term_taxonomy_id = tr.term_taxonomy_id AND tt.taxonomy = 'product_cat'
      LEFT JOIN drinks.wp_terms t ON t.term_id = tt.term_id
      WHERE p.post_type = 'product' AND p.post_status = 'publish'
      GROUP BY p.ID
    `);
    await db.query('UPDATE products SET volume_tiers = NULL');
    let bmplMatched = 0;
    const tiersJson = JSON.stringify(LIVE_BMPL_TIERS);
    for (const row of wpBmpl) {
      const cats = String(row.cats || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (cats.some((c) => EXCLUDED_BMPL_CATS.has(c))) continue;
      const [res] = await db.query<any>(
        `UPDATE products SET volume_tiers = ?
         WHERE (sku IS NOT NULL AND sku != '' AND sku = ?) OR slug = ?`,
        [tiersJson, row.sku || '__none__', row.slug || '__none__']
      );
      if ((res as any).affectedRows > 0) bmplMatched += 1;
    }
    console.log(`[backfill] Buy More Pay Less volume_tiers set on ${bmplMatched} products.`);

    // 5. Country of Origin (`pa_country`), Fabrication Type (`pa_fabrication`), Product Tags (`product_tag`)
    const [wpAttrs] = await db.query<any>(`
      SELECT p.ID, p.post_name AS slug,
             MAX(CASE WHEN pm.meta_key = '_sku' THEN pm.meta_value END) AS sku,
             MAX(CASE WHEN tt.taxonomy = 'pa_country' THEN t.name END) AS country,
             MAX(CASE WHEN tt.taxonomy = 'pa_fabrication' THEN t.name END) AS fabrication,
             GROUP_CONCAT(DISTINCT CASE WHEN tt.taxonomy = 'product_tag' THEN t.slug END) AS tags
      FROM drinks.wp_posts p
      LEFT JOIN drinks.wp_postmeta pm ON pm.post_id = p.ID AND pm.meta_key = '_sku'
      LEFT JOIN drinks.wp_term_relationships tr ON tr.object_id = p.ID
      LEFT JOIN drinks.wp_term_taxonomy tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
        AND tt.taxonomy IN ('pa_country', 'pa_fabrication', 'product_tag')
      LEFT JOIN drinks.wp_terms t ON t.term_id = tt.term_id
      WHERE p.post_type = 'product' AND p.post_status IN ('publish', 'draft')
      GROUP BY p.ID
      HAVING country IS NOT NULL OR fabrication IS NOT NULL OR tags IS NOT NULL
    `);
    let countryCount = 0;
    let fabCount = 0;
    let tagsCount = 0;
    for (const row of wpAttrs) {
      const country = row.country ? normalizeLabel(row.country) : null;
      const fab = row.fabrication ? normalizeLabel(row.fabrication) : null;
      const tagList = row.tags
        ? String(row.tags).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
        : [];
      const [res] = await db.query<any>(
        `UPDATE products
         SET country_of_origin = COALESCE(?, country_of_origin),
             fabrication_type = COALESCE(?, fabrication_type),
             tags = COALESCE(?, tags)
         WHERE (sku IS NOT NULL AND sku != '' AND sku = ?) OR slug = ?`,
        [country, fab, tagList.length ? JSON.stringify(tagList) : null, row.sku || '__none__', row.slug || '__none__']
      );
      if ((res as any).affectedRows > 0) {
        if (country) countryCount += 1;
        if (fab) fabCount += 1;
        if (tagList.length) tagsCount += 1;
      }
    }
    console.log(`[backfill] Attributes synced — country: ${countryCount}, fabrication: ${fabCount}, tags: ${tagsCount}`);

    // 6. Long descriptions & Yoast SEO meta for products
    const [wpSeo] = await db.query<any>(`
      SELECT p.post_name AS slug, p.post_content AS content,
             MAX(CASE WHEN pm.meta_key = '_sku' THEN pm.meta_value END) AS sku,
             MAX(CASE WHEN pm.meta_key = '_yoast_wpseo_title' THEN pm.meta_value END) AS seo_title,
             MAX(CASE WHEN pm.meta_key = '_yoast_wpseo_metadesc' THEN pm.meta_value END) AS seo_desc
      FROM drinks.wp_posts p
      LEFT JOIN drinks.wp_postmeta pm ON pm.post_id = p.ID AND pm.meta_key IN ('_sku', '_yoast_wpseo_title', '_yoast_wpseo_metadesc')
      WHERE p.post_type = 'product' AND p.post_status = 'publish'
      GROUP BY p.ID
    `);
    let seoCount = 0;
    for (const row of wpSeo) {
      const cleanDesc = stripWpShortcodes(row.content || '');
      const seoTitle = row.seo_title ? String(row.seo_title).trim() : null;
      const seoDesc = row.seo_desc ? String(row.seo_desc).trim() : null;
      if (!cleanDesc && !seoTitle && !seoDesc) continue;
      const [res] = await db.query<any>(
        `UPDATE products
         SET description = CASE WHEN (description IS NULL OR description = '') AND ? != '' THEN ? ELSE description END,
             meta_title = CASE WHEN (meta_title IS NULL OR meta_title = '') AND ? IS NOT NULL THEN ? ELSE meta_title END,
             meta_description = CASE WHEN (meta_description IS NULL OR meta_description = '') AND ? IS NOT NULL THEN ? ELSE meta_description END
         WHERE (sku IS NOT NULL AND sku != '' AND sku = ?) OR slug = ?`,
        [cleanDesc, cleanDesc, seoTitle, seoTitle, seoDesc, seoDesc, row.sku || '__none__', row.slug || '__none__']
      );
      if ((res as any).affectedRows > 0) seoCount += 1;
    }
    console.log(`[backfill] Descriptions/Yoast SEO backfilled on ${seoCount} products.`);

    // 7. Migrate the 3 live Blog Posts into `pages` and tag with `blog` + `news`
    const blogMappings: Record<string, { slug: string; image: string; excerpt: string; publishDate: string }> = {
      'new-home-decor-from-john-doerson': {
        slug: 'single-malt-vs-blended-whisky',
        image: '/images/d4l/editorial-whisky.webp',
        excerpt: 'When exploring the world of whisky, two terms frequently come up: single malt and blended whisky. While both offer rich and complex flavours, each has its own craft and character.',
        publishDate: '2025-02-20'
      },
      'e-cigarettes-vs-classic-cigarettes': {
        slug: 'e-cigarettes-vs-classic-cigarettes',
        image: '/images/d4l/editorial-ecig.webp',
        excerpt: 'As smoking habits evolve, many adult users are exploring alternatives to traditional cigarettes. Compare classic packs and modern e-cigarettes available across Lebanon.',
        publishDate: '2025-07-07'
      },
      'role-of-regie-in-regulating-the-lebanese-tobacco-industry': {
        slug: 'role-of-regie-in-regulating-the-lebanese-tobacco-industry',
        image: '/images/d4l/editorial-regie.webp',
        excerpt: 'In Lebanon, the tobacco industry occupies a distinctive role both economically and culturally. At the heart of this sector is the Régie Libanaise des Tabacs et Tombacs.',
        publishDate: '2025-02-20'
      }
    };

    const [wpPosts] = await db.query<any>(
      `SELECT ID, post_name, post_title, post_content, post_date
       FROM drinks.wp_posts
       WHERE post_type = 'post' AND post_status = 'publish'
       ORDER BY ID ASC`
    );
    for (const post of wpPosts) {
      const mapping = blogMappings[post.post_name] || {
        slug: post.post_name,
        image: '/images/d4l/editorial-whisky.webp',
        excerpt: '',
        publishDate: '2025-02-20'
      };
      const cleanedHtml = stripWpShortcodes(post.post_content || '');
      const plainExcerpt = mapping.excerpt || cleanedHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 190);

      const [existing] = await db.query<any>('SELECT id FROM pages WHERE slug = ?', [mapping.slug]);
      let pageId: number;
      if (existing.length > 0) {
        pageId = existing[0].id;
        await db.query(
          `UPDATE pages SET title = ?, content = ?, description = ?, meta_description = ?, page_image = ?, page_image_thumb = ?, publish_date = ?, status = 'published', updated_at = NOW()
           WHERE id = ?`,
          [post.post_title, cleanedHtml, plainExcerpt, plainExcerpt, mapping.image, mapping.image, mapping.publishDate, pageId]
        );
      } else {
        const [ins] = await db.query<any>(
          `INSERT INTO pages (title, slug, content, description, meta_description, page_image, page_image_thumb, publish_date, status, order_index)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', 0)`,
          [post.post_title, mapping.slug, cleanedHtml, plainExcerpt, plainExcerpt, mapping.image, mapping.image, mapping.publishDate]
        );
        pageId = (ins as any).insertId;
      }
      for (const slug of ['blog', 'news']) {
        const tagId = tagMap.get(slug);
        if (tagId) {
          await db.query('INSERT IGNORE INTO page_tag_relationships (page_id, tag_id) VALUES (?, ?)', [pageId, tagId]);
        }
      }
    }
    console.log(`[backfill] Blog posts migrated: ${wpPosts.length}`);

    // 8. Backfill customer phone & date_of_birth from wp_usermeta
    const [wpUsers] = await db.query<any>(`
      SELECT u.user_email AS email,
             MAX(CASE WHEN um.meta_key IN ('phone','billing_phone') THEN um.meta_value END) AS phone,
             MAX(CASE WHEN um.meta_key = 'dob' THEN um.meta_value END) AS dob
      FROM drinks.wp_users u
      LEFT JOIN drinks.wp_usermeta um ON um.user_id = u.ID AND um.meta_key IN ('phone','billing_phone','dob')
      GROUP BY u.ID
    `);
    let usersUpdated = 0;
    for (const u of wpUsers) {
      const dob = u.dob && /^\d{4}-\d{2}-\d{2}$/.test(String(u.dob).trim()) ? String(u.dob).trim() : null;
      const phone = u.phone ? String(u.phone).trim().slice(0, 32) : null;
      if (!dob && !phone) continue;
      const [res] = await db.query<any>(
        `UPDATE users
         SET date_of_birth = COALESCE(date_of_birth, ?)
         WHERE LOWER(email) = LOWER(?)`,
        [dob, u.email]
      );
      if ((res as any).affectedRows > 0) usersUpdated += 1;
    }
    console.log(`[backfill] Customer DOB backfilled: ${usersUpdated}`);
  }

  // 9. Fix duplicate brand names (merge CHIVAS -> CHIVAS REGAL, DOMAINE DE TOURELLES -> DOMAINE DES TOURELLES)
  const brandMerges: Array<[string, string]> = [
    ['chivas', 'chivas-regal'],
    ['domaine-de-tourelles', 'domaine-des-tourelles']
  ];
  for (const [dupSlug, canonicalSlug] of brandMerges) {
    const [dupRows] = await db.query<any>('SELECT id FROM brands WHERE slug = ?', [dupSlug]);
    const [canRows] = await db.query<any>('SELECT id FROM brands WHERE slug = ?', [canonicalSlug]);
    if (dupRows.length && canRows.length) {
      await db.query('UPDATE products SET brand_id = ? WHERE brand_id = ?', [canRows[0].id, dupRows[0].id]);
      await db.query('UPDATE brands SET is_active = 0 WHERE id = ?', [dupRows[0].id]);
      console.log(`[backfill] Merged duplicate brand ${dupSlug} -> ${canonicalSlug}`);
    }
  }

  // 10. Fix content pages (careers mailto, shipment-policy Lorem Ipsum, structured FAQs with #shipment anchor)
  await db.query(
    `UPDATE pages SET content = REPLACE(content, 'href="cs@drinks4lessonline.com"', 'href="mailto:cs@drinks4lessonline.com"')
     WHERE slug = 'careers'`
  );

  const cleanShipmentPolicy = `
<div class="d4l-policy-doc">
  <section id="shipment">
    <h2>Delivery Across Lebanon</h2>
    <ul>
      <li><strong>Delivery Coverage:</strong> Across Lebanon only.</li>
      <li><strong>Estimated Delivery Time:</strong> 1 business day within Greater Beirut; 2 business days for other Lebanese regions.</li>
      <li><strong>Delivery Fees:</strong> 2$ to 5$ depending on your area and elevation zone. Orders above 20 kg are subject to an additional charge of 0.15$ per extra kg.</li>
      <li><strong>Contact Before Delivery:</strong> Clients will be contacted by phone for delivery coordination and instructions.</li>
      <li><strong>Age Requirement:</strong> Alcohol and tobacco deliveries are strictly for adults aged 18+. Valid photo ID is required upon receipt.</li>
    </ul>
  </section>
  <section id="pickup">
    <h2>In-Store Pickup (Free — 0$)</h2>
    <p>You may choose free in-store pickup at checkout from either of our two branches:</p>
    <ul>
      <li><strong>Zouk Mosbeh Branch:</strong> Mon–Sat, 8:45 AM – 6:30 PM</li>
      <li><strong>Sahel Alma Branch:</strong> Mon–Fri, 8:45 AM – 4:00 PM</li>
    </ul>
    <p>Pickup orders are ready within <strong>4 hours</strong> when placed before 2:00 PM, or at <strong>10:00 AM the next business day</strong> for orders placed after 2:00 PM.</p>
    <p><a href="${PICKUP_MAP_URL}" target="_blank" rel="noopener noreferrer">View our pickup branches on Google Maps</a></p>
  </section>
  <section id="notes">
    <h2>Important Notes</h2>
    <p>Delivery times may vary during peak seasons, public holidays, or due to unforeseen circumstances. All deliveries comply with Lebanese laws and regulations.</p>
  </section>
</div>`.trim();

  await db.query(
    `UPDATE pages SET content = ?, meta_description = 'Delivery times, Lebanon zone fees (2$-5$), weight surcharges, and free Zouk Mosbeh & Sahel Alma store pickup.'
     WHERE slug = 'shipment-policy'`,
    [cleanShipmentPolicy]
  );

  const structuredFaqs = `
<div class="d4l-faq-accordion">
  <details id="shipment" open>
    <summary>Shipment &amp; Pickup Policy</summary>
    <div class="d4l-faq-body">
      <p><strong>Delivery across Lebanon only:</strong> 1 business day in Greater Beirut / 2 business days in other regions.</p>
      <p><strong>Delivery Fees:</strong> 2$–5$ based on your area (orders above 20 kg are subject to an additional charge of 0.15$ per extra kg).</p>
      <p><strong>In-store pickup (Free):</strong> Available at our Zouk Mosbeh and Sahel Alma branches. Ready in 4 hours (if ordered before 2:00 PM) or at 10:00 AM next business day. <a href="${PICKUP_MAP_URL}" target="_blank" rel="noopener noreferrer">View on map</a>.</p>
      <p><strong>Age Verification:</strong> Alcohol &amp; tobacco are strictly for ages 18+ only; ID is required upon delivery or pickup.</p>
      <p>Clients will be contacted by phone for delivery instructions. Delivery times may vary during peak seasons, holidays, or unforeseen circumstances. All deliveries follow Lebanese laws, import bans, duties, and restrictions.</p>
    </div>
  </details>
  <details id="payment">
    <summary>Payment Options</summary>
    <div class="d4l-faq-body">
      <p><strong>Cash on Delivery (COD):</strong> Pay the driver in cash upon delivery or at the store when picking up your order.</p>
      <p><strong>Whish Money:</strong> Transfer the order total to <strong>+961 3 618 944</strong> and send your payment receipt (mentioning your order number) via WhatsApp to <strong>+961 81 143 065</strong> so we can confirm and process your order.</p>
      <p>Online credit/debit card payments are currently not accepted.</p>
    </div>
  </details>
  <details id="returns">
    <summary>Exchange &amp; Returns Policy</summary>
    <div class="d4l-faq-body">
      <p><strong>Tobacco Products:</strong> No returns or exchanges on tobacco products.</p>
      <p><strong>Beverages:</strong> Unopened beverages in their original sealed condition may be exchanged or returned within 10 days at our Zouk Mosbeh or Sahel Alma branches with proof of purchase.</p>
    </div>
  </details>
  <details id="changes">
    <summary>Order Changes &amp; Cancellations</summary>
    <div class="d4l-faq-body">
      <p>You may request changes or cancellations within <strong>2 hours</strong> of placing your order by contacting us on WhatsApp at <strong>+961 81 143 065</strong> or emailing <a href="mailto:cs@drinks4lessonline.com">cs@drinks4lessonline.com</a>.</p>
    </div>
  </details>
  <details id="wholesale">
    <summary>Bulk &amp; Wholesale Orders</summary>
    <div class="d4l-faq-body">
      <p>Enjoy automatic savings on selected beverages with our <strong>Buy More, Pay Less</strong> quantity tiers (3–4 items: 2% off, 5–9 items: 5% off, 10+ items: 7% off). Large wholesale orders are available for pickup from our Zouk Mosbeh branch.</p>
    </div>
  </details>
  <details id="legal">
    <summary>Legal Authorization</summary>
    <div class="d4l-faq-body">
      <p>Drinks4Less is operated by <strong>WADIHCO SARL</strong>, officially licensed by the Régie Libanaise des Tabacs et Tombacs.</p>
    </div>
  </details>
  <details id="contact">
    <summary>Contact &amp; Customer Support</summary>
    <div class="d4l-faq-body">
      <p>Phone / WhatsApp: <a href="https://wa.me/96181143065" target="_blank" rel="noopener noreferrer">+961 81 143 065</a><br>
      Email: <a href="mailto:cs@drinks4lessonline.com">cs@drinks4lessonline.com</a><br>
      Zouk Mosbeh Branch: Mon–Sat 8:45 AM – 6:30 PM | Sahel Alma Branch: Mon–Fri 8:45 AM – 4:00 PM</p>
    </div>
  </details>
</div>`.trim();

  await db.query(`UPDATE pages SET content = ? WHERE slug = 'faqs'`, [structuredFaqs]);
  console.log('[backfill] Careers, Shipment Policy, and structured FAQs updated.');

  // 11. Ensure BOTH Pickup stores exist in all 3 Lebanon shipping zones
  const [zones] = await db.query<any>('SELECT id, name FROM shipping_zones WHERE is_active = 1');
  for (const zone of zones) {
    const [rates] = await db.query<any>('SELECT id, name FROM shipping_rates WHERE zone_id = ?', [zone.id]);
    const hasZouk = rates.some((r: any) => /zouk\s+mosbeh/i.test(r.name));
    const hasSahel = rates.some((r: any) => /sahel\s+alma/i.test(r.name));
    if (!hasZouk) {
      await db.query(
        `INSERT INTO shipping_rates (zone_id, name, description, method, base_rate, per_item_rate, per_weight_rate, estimated_days, is_active, order_index)
         VALUES (?, 'Pickup — Zouk Mosbeh', ?, 'flat_rate', 0.00, 0.00, 0.00, 0, 1, 2)`,
        [zone.id, PICKUP_MAP_URL]
      );
    }
    if (!hasSahel) {
      await db.query(
        `INSERT INTO shipping_rates (zone_id, name, description, method, base_rate, per_item_rate, per_weight_rate, estimated_days, is_active, order_index)
         VALUES (?, 'Pickup — Sahel Alma', ?, 'flat_rate', 0.00, 0.00, 0.00, 0, 1, 3)`,
        [zone.id, PICKUP_MAP_URL]
      );
    }
    await db.query(
      `UPDATE shipping_rates SET description = ? WHERE zone_id = ? AND name LIKE 'Pickup%'`,
      [PICKUP_MAP_URL, zone.id]
    );
  }
  console.log('[backfill] Both Zouk Mosbeh and Sahel Alma pickup options ensured on all shipping zones.');

  // 12. Update Whish Money payment method & core Drinks4Less settings
  await db.query(
    `UPDATE payment_methods
     SET name = 'Whish Money',
         description = '-- transfer to +9613618944 — send us the receipt via WhatsApp to +96181143065',
         is_active = 1
     WHERE code = 'whish'`
  );
  await db.query(
    `UPDATE payment_methods
     SET name = 'Cash on Delivery',
         description = 'Pay with cash upon delivery.',
         is_active = 1
     WHERE code = 'cash_on_delivery'`
  );

  await upsertSiteSetting('siteSlogan', 'Buy More. Pay Less.');
  await upsertSiteSetting('ecommerce_store_name', 'Drinks4Less');
  await upsertSiteSetting('ecommerce_store_email', 'cs@drinks4lessonline.com');
  await upsertSiteSetting('ecommerce_store_phone', '+961 81 143 065');
  await upsertSiteSetting('ecommerce_store_address', 'King Jesus Main Road, Zouk Mosbeh, Lebanon');
  await upsertSiteSetting('ecommerce_currency', 'USD');
  await upsertSiteSetting('ecommerce_currency_symbol', '$');
  await ensureSettingIfMissing('ecommerce_gift_wrap_fee', '2');
  await ensureSettingIfMissing('ecommerce_gift_wrap_enabled', 'true');
  await upsertSiteSetting(
    'ecommerce_whish_instructions',
    'You have selected to pay through Whish Money. Transfer to +961 3 618 944 and send us the payment receipt (mentioning your order number) via WhatsApp to +961 81 143 065 so that we can confirm and proceed with your order.'
  );
  await ensureSettingIfMissing('ecommerce_admin_order_emails', 'roubarizk@yahoo.com, george@wadihco.com');
  await ensureSettingIfMissing('ecommerce_shipping_zones_enabled', 'true');
  await ensureSettingIfMissing('ecommerce_shipping_methods', JSON.stringify(['custom']), 'object');

  // Age gate & top bar settings (editable in Admin)
  await ensureSettingIfMissing('age_gate_enabled', 'true');
  await ensureSettingIfMissing('age_gate_title', 'AGE VERIFICATION');
  await ensureSettingIfMissing(
    'age_gate_body',
    'This website contains information on tobacco and alcoholic products which are intended for adults. You must be at least 18 years old to enter. By entering, you verify that you meet the legal age requirements for purchasing tobacco and alcoholic products in your location.'
  );
  await ensureSettingIfMissing('age_gate_yes_label', 'I AM 18 OR OLDER');
  await ensureSettingIfMissing('age_gate_no_label', 'I AM UNDER 18');
  await ensureSettingIfMissing('topbar_text', 'DELIVERY ACROSS LEBANON');
  await ensureSettingIfMissing('topbar_link_label', 'Details');
  await ensureSettingIfMissing('topbar_link_url', '/faqs#shipment');

  // Fix imported order subtotals where subtotal was wrongly stored equal to total_amount
  await db.query(
    `UPDATE orders
     SET subtotal = GREATEST(0, total_amount - shipping_amount - tax_amount - gift_wrap_fee + discount_amount)
     WHERE shipping_amount > 0 AND ABS(subtotal - total_amount) < 0.01`
  );

  // Sync product_category_relations for any product missing its primary category_id link
  await db.query(
    `INSERT IGNORE INTO product_category_relations (product_id, category_id)
     SELECT id, category_id FROM products WHERE category_id IS NOT NULL`
  );

  console.log('[backfill] Complete!');
  process.exit(0);
}

run().catch((err) => {
  console.error('[backfill] Failed:', err);
  process.exit(1);
});

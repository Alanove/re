"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SitemapController = void 0;
const database_1 = require("../config/database");
function xmlEscape(value) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
class SitemapController {
    static async index(req, res) {
        const host = `${req.protocol}://${req.get('host')}`;
        const urls = new Set([
            `${host}/`,
            `${host}/our-categories`,
            `${host}/contact-us`,
            `${host}/blog`
        ]);
        try {
            const [products] = await database_1.db.query(`SELECT slug FROM products WHERE status = 'published' AND is_active = 1 AND slug IS NOT NULL AND slug <> ''`);
            for (const row of products)
                urls.add(`${host}/shop/product/${row.slug}`);
            const [categories] = await database_1.db.query(`SELECT slug FROM product_categories WHERE is_active = 1 AND slug IS NOT NULL AND slug <> ''`);
            for (const row of categories)
                urls.add(`${host}/shop/category/${row.slug}`);
            let blogPageIds = new Set();
            try {
                const [blogRows] = await database_1.db.query(`SELECT ptr.page_id
           FROM page_tag_relationships ptr
           JOIN page_tags pt ON pt.id = ptr.tag_id
           WHERE pt.slug IN ('blog', 'news')`);
                blogPageIds = new Set(blogRows.map((r) => Number(r.page_id)));
            }
            catch {
            }
            const [pages] = await database_1.db.query(`SELECT id, slug FROM pages WHERE status = 'published' AND slug IS NOT NULL AND slug <> ''`);
            for (const row of pages) {
                if (blogPageIds.has(Number(row.id))) {
                    urls.add(`${host}/blog/${row.slug}`);
                }
                else {
                    urls.add(`${host}/${row.slug}`);
                }
            }
        }
        catch (error) {
            console.error('Sitemap query failed:', error);
        }
        const body = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            ...[...urls].map((loc) => `  <url><loc>${xmlEscape(loc)}</loc></url>`),
            '</urlset>',
            ''
        ].join('\n');
        res.type('application/xml').send(body);
    }
}
exports.SitemapController = SitemapController;
//# sourceMappingURL=sitemapController.js.map
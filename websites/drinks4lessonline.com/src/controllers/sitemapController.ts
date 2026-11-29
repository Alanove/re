import { Request, Response } from 'express';
import { db } from '../config/database';

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class SitemapController {
  public static async index(req: Request, res: Response): Promise<void> {
    const host = `${req.protocol}://${req.get('host')}`;
    const urls = new Set<string>([
      `${host}/`,
      `${host}/our-categories`,
      `${host}/contact-us`,
      `${host}/blog`
    ]);
    try {
      const [products] = await db.query<{ slug: string }>(
        `SELECT slug FROM products WHERE status = 'published' AND is_active = 1 AND slug IS NOT NULL AND slug <> ''`
      );
      for (const row of products) urls.add(`${host}/shop/product/${row.slug}`);

      const [categories] = await db.query<{ slug: string }>(
        `SELECT slug FROM product_categories WHERE is_active = 1 AND slug IS NOT NULL AND slug <> ''`
      );
      for (const row of categories) urls.add(`${host}/shop/category/${row.slug}`);

      // Blog post IDs so they map to /blog/:slug rather than /:slug
      let blogPageIds = new Set<number>();
      try {
        const [blogRows] = await db.query<{ page_id: number }>(
          `SELECT ptr.page_id
           FROM page_tag_relationships ptr
           JOIN page_tags pt ON pt.id = ptr.tag_id
           WHERE pt.slug IN ('blog', 'news')`
        );
        blogPageIds = new Set(blogRows.map((r) => Number(r.page_id)));
      } catch {
        // page_tags may not exist yet
      }

      const [pages] = await db.query<{ id: number; slug: string }>(
        `SELECT id, slug FROM pages WHERE status = 'published' AND slug IS NOT NULL AND slug <> ''`
      );
      for (const row of pages) {
        if (blogPageIds.has(Number(row.id))) {
          urls.add(`${host}/blog/${row.slug}`);
        } else {
          urls.add(`${host}/${row.slug}`);
        }
      }
    } catch (error) {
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

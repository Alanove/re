import type { Request, Response } from 'express';
import type { Settings } from '../domain/models.js';
import { NotFoundError } from '../errors/httpError.js';
import { parseOrThrow } from '../middleware/validate.js';
import { catalogPageQuerySchema, catalogSlugParamsSchema } from '../schemas/publicSchemas.js';
import { PRODUCTS_BASE, catalogService, type ProductView } from '../services/catalogService.js';
import { excerpt } from '../services/sanitizeService.js';

const RELATED_LIMIT = 4;

function applySeo(
  res: Response,
  title: string,
  description: string,
  image: string,
  override?: { title: string; description: string; keywords: string },
  canonicalPath?: string
): void {
  const settings = res.locals.settings as Settings;
  const seo = res.locals.seo as Record<string, string>;
  res.locals.seo = {
    ...seo,
    title: override?.title || `${title} | ${settings.siteName}`,
    description: override?.description || description || seo.description,
    keywords: override?.keywords || seo.keywords,
    image: image || seo.image,
    canonical: canonicalPath ? `${res.locals.baseUrl as string}${canonicalPath}` : seo.canonical
  };
}

function productJsonLd(product: ProductView, baseUrl: string, siteName: string): string {
  const absolute = (url: string): string => (url.startsWith('http') ? url : `${baseUrl}${url}`);
  const sources = product.images.length > 0 ? product.images.map((image) => image.src) : product.category.cover ? [product.category.cover] : [];
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    ...(product.model ? { sku: product.model, mpn: product.model } : {}),
    description: product.summary || excerpt(product.description, 300) || product.tagline,
    image: sources.map(absolute),
    category: product.category.name,
    url: absolute(product.url),
    seller: { '@type': 'Organization', name: siteName }
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export class CatalogController {
  public static async index(_req: Request, res: Response): Promise<void> {
    const categories = await catalogService.getPublishedCategories();
    applySeo(res, 'Products', 'Skid-mounted filtration, separation, gas conditioning, injection, compressor and solar pump systems.', categories[0]?.cover ?? '');
    res.render('catalog/index', {
      categories,
      breadcrumbs: [{ title: 'Home', url: '/' }, { title: 'Products', url: PRODUCTS_BASE }],
      bodyClass: 'is-catalog'
    });
  }

  public static async category(req: Request, res: Response): Promise<void> {
    const { category: slug } = parseOrThrow(catalogSlugParamsSchema, req.params);
    const query = parseOrThrow(catalogPageQuerySchema, req.query);
    const category = await catalogService.findCategoryBySlug(slug.toLowerCase());
    if (!category) {
      throw new NotFoundError(`No product category exists at ${req.path}.`);
    }
    if (slug !== category.slug) {
      res.redirect(301, category.url);
      return;
    }
    const [allCategories, listing] = await Promise.all([catalogService.getPublishedCategories(), catalogService.listProducts({ categoryId: category.id, page: query.page })]);
    const pageUrl = (page: number): string => (page > 1 ? `${category.url}?page=${page}` : category.url);
    applySeo(res, category.name, category.summary || excerpt(category.description, 160), category.cover, category.seo, pageUrl(listing.page));
    res.render('catalog/category', {
      category,
      categories: allCategories,
      listing,
      pageUrl,
      breadcrumbs: [{ title: 'Home', url: '/' }, { title: 'Products', url: PRODUCTS_BASE }, { title: category.name, url: category.url }],
      bodyClass: 'is-catalog'
    });
  }

  public static async product(req: Request, res: Response): Promise<void> {
    const params = parseOrThrow(catalogSlugParamsSchema, req.params);
    const product = await catalogService.findProduct(params.category.toLowerCase(), (params.product ?? '').toLowerCase());
    if (!product) {
      throw new NotFoundError(`No product exists at ${req.path}.`);
    }
    if (req.path !== product.url) {
      res.redirect(301, product.url);
      return;
    }
    const [related, categories] = await Promise.all([catalogService.relatedProducts(product, RELATED_LIMIT), catalogService.getPublishedCategories()]);
    const settings = res.locals.settings as Settings;
    const cover = product.images[0]?.src ?? product.category.cover;
    applySeo(res, product.model ? `${product.name} ${product.model}` : product.name, product.summary || product.tagline || excerpt(product.description, 160), cover, product.seo);
    res.render('catalog/product', {
      product,
      related,
      categories,
      jsonLd: productJsonLd(product, res.locals.baseUrl as string, settings.siteName),
      breadcrumbs: [
        { title: 'Home', url: '/' },
        { title: 'Products', url: PRODUCTS_BASE },
        { title: product.category.name, url: product.category.url },
        { title: product.name, url: product.url }
      ],
      bodyClass: 'is-product'
    });
  }
}

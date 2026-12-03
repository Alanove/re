import type { Request, Response } from 'express';
import { loadTransformConfig } from '../config/transform.js';
import type { Home, Settings } from '../domain/models.js';
import { HttpError, NotFoundError } from '../errors/httpError.js';
import { resolveBaseUrl } from '../middleware/siteLocals.js';
import { safeParseFields } from '../middleware/validate.js';
import { contactFormSchema, quoteFormSchema } from '../schemas/publicSchemas.js';
import { captchaService } from '../services/captchaService.js';
import { catalogService, type CategoryView, type ProductCard } from '../services/catalogService.js';
import { contactService } from '../services/contactService.js';
import { homeService } from '../services/homeService.js';
import { pagesService, type PageNode } from '../services/pagesService.js';
import { excerpt } from '../services/sanitizeService.js';

interface FormState {
  values: Record<string, string>;
  errors: Record<string, string>;
  sent: boolean;
  message: string;
}

function emptyForm(sent = false): FormState {
  return { values: {}, errors: {}, sent, message: '' };
}

function wantsJson(req: Request): boolean {
  return (req.get('accept') ?? '').includes('application/json');
}

function pageSeo(res: Response, page: PageNode): void {
  const settings = res.locals.settings as Settings;
  const seo = res.locals.seo as Record<string, string>;
  res.locals.seo = {
    ...seo,
    title: page.seo.title || `${page.title} | ${settings.siteName}`,
    description: page.seo.description || page.summary || excerpt(page.content, 160) || seo.description,
    keywords: page.seo.keywords || seo.keywords,
    image: page.heroImage || seo.image
  };
}

function pickValues(body: unknown, keys: string[]): Record<string, string> {
  const source = (body ?? {}) as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const key of keys) {
    const value = source[key];
    values[key] = typeof value === 'string' ? value : '';
  }
  return values;
}

export class PublicController {
  public static async home(_req: Request, res: Response): Promise<void> {
    const home = await homeService.get();
    res.render('home', {
      home,
      ...(await PublicController.homeCatalog(home)),
      homeIndustries: home.industries.enabled ? await PublicController.industryPages() : [],
      bodyClass: 'is-home'
    });
  }

  private static async homeCatalog(home: Home): Promise<{ homeCategories: CategoryView[]; homeProducts: ProductCard[] }> {
    const [categories, homeProducts] = await Promise.all([
      catalogService.getPublishedCategories(),
      home.featuredProducts.enabled ? catalogService.featuredProducts(home.featuredProducts.limit) : Promise.resolve([])
    ]);
    const picked = home.categories.categoryIds;
    const homeCategories =
      picked.length > 0 ? picked.flatMap((id) => categories.filter((category) => category.id === id)) : categories.filter((category) => category.productCount > 0);
    return { homeCategories, homeProducts };
  }

  private static async industryPages(): Promise<PageNode[]> {
    const config = await loadTransformConfig();
    const root = await pagesService.findPublishedByKey(config.pages.industriesPageKey);
    return root ? root.children : [];
  }

  public static async page(req: Request, res: Response): Promise<void> {
    const page = await pagesService.findPublishedByPath(req.path);
    if (!page) {
      const legacy = await PublicController.keyRedirect(req.path);
      if (legacy) {
        res.redirect(301, legacy);
        return;
      }
      throw new NotFoundError(`No page exists at ${req.path}.`);
    }
    const form = emptyForm(req.query.sent === '1');
    const preset = typeof req.query.category === 'string' ? req.query.category.toLowerCase() : '';
    if (/^[a-z0-9][a-z0-9-]{0,79}$/.test(preset)) {
      form.values.category = preset;
    }
    await PublicController.renderPage(res, page, form);
  }

  public static async submitContact(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(contactFormSchema, req.body);
    if (!parsed.ok) {
      await PublicController.respondWithErrors(req, res, 'contact', parsed.fields);
      return;
    }
    try {
      captchaService.verify(parsed.data.captcha, 'contact', req.ip ?? '');
      await contactService.submit(parsed.data, { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' });
    } catch (error) {
      if (error instanceof HttpError && error.fields) {
        await PublicController.respondWithErrors(req, res, 'contact', error.fields);
        return;
      }
      throw error;
    }
    if (wantsJson(req)) {
      res.json({ success: true, message: (res.locals.settings as Settings).thankYouMessage });
      return;
    }
    const page = await PublicController.formPage('contact');
    res.redirect(303, `${page?.url ?? '/'}?sent=1#contact-form`);
  }

  public static async submitQuote(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(quoteFormSchema, req.body);
    if (!parsed.ok) {
      await PublicController.respondWithErrors(req, res, 'quote', parsed.fields);
      return;
    }
    try {
      captchaService.verify(parsed.data.captcha, 'quote', req.ip ?? '');
      await contactService.submitQuote(parsed.data, { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' });
    } catch (error) {
      if (error instanceof HttpError && error.fields) {
        await PublicController.respondWithErrors(req, res, 'quote', error.fields);
        return;
      }
      throw error;
    }
    if (wantsJson(req)) {
      res.json({ success: true, message: (res.locals.settings as Settings).thankYouMessage });
      return;
    }
    const page = await PublicController.formPage('quote');
    res.redirect(303, `${page?.url ?? '/'}?sent=1#quote-form`);
  }

  public static async sitemap(req: Request, res: Response): Promise<void> {
    const baseUrl = resolveBaseUrl(req);
    const pages = (await pagesService.getPublishedTree()).flatMap(function flat(node): PageNode[] {
      return [node, ...node.children.flatMap(flat)];
    });
    const urls = [...new Set(['/', ...pages.map((page) => page.url), ...(await catalogService.sitemapUrls())])];
    const body = urls
      .map((url) => `  <url><loc>${baseUrl}${url === '/' ? '/' : url}</loc></url>`)
      .join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  }

  public static robots(req: Request, res: Response): void {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
  }

  private static async respondWithErrors(req: Request, res: Response, form: 'contact' | 'quote', fields: Record<string, string>): Promise<void> {
    const message = 'Please correct the highlighted fields.';
    if (wantsJson(req)) {
      res.status(422).json({ success: false, message, fields });
      return;
    }
    const values = pickValues(req.body, form === 'contact' ? ['name', 'email', 'company', 'phone', 'topic', 'message'] : ['name', 'email', 'company', 'phone', 'category', 'message']);
    res.status(422);
    const page = await PublicController.formPage(form);
    if (!page) {
      throw new NotFoundError('This form is not available right now.');
    }
    await PublicController.renderPage(res, page, { values, errors: fields, sent: false, message });
  }

  private static async formPage(form: 'contact' | 'quote'): Promise<PageNode | null> {
    const config = await loadTransformConfig();
    return pagesService.findPublishedByKey(form === 'contact' ? config.pages.contactPageKey : config.pages.quotePageKey);
  }

  private static async renderPage(res: Response, page: PageNode, form: FormState): Promise<void> {
    const published = await pagesService.inheritHeroForPublish(page);
    pageSeo(res, published);
    const [sectionRoot, gallery] = await Promise.all([pagesService.getSectionRoot(published), pagesService.getPageImages(published.id)]);
    const breadcrumbs = [{ title: 'Home', url: '/' }, ...published.ancestors, { id: published.id, title: published.title, url: published.url }];
    const isSection = published.kind === 'section' || (published.content.trim() === '' && published.children.length > 0);
    const view = published.kind === 'contact' ? 'contact' : published.kind === 'quote' ? 'quote' : isSection ? 'section' : 'page';
    res.render(view, {
      page: published,
      sectionRoot,
      gallery,
      breadcrumbs,
      contactForm: form,
      quoteForm: form,
      quoteCategories: view === 'quote' ? await catalogService.getPublishedCategories() : [],
      bodyClass: `is-${view}`
    });
  }

  private static async keyRedirect(requestPath: string): Promise<string | null> {
    const segments = requestPath.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (!last) {
      return null;
    }
    const page = await pagesService.findPublishedByKey(last.toLowerCase());
    return page && page.url !== requestPath ? page.url : null;
  }
}

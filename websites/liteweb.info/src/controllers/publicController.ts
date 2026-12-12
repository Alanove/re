import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import type { LocaleCode, Settings } from '../domain/models.js';
import { pickLocalized } from '../domain/models.js';
import { NotFoundError } from '../errors/httpError.js';
import { absoluteUrl, blogPublicSlug, localeFromRequest, localePath, stripLocalePrefix } from '../lib/locale.js';
import { resolveBaseUrl } from '../middleware/siteLocals.js';
import { safeParseFields } from '../middleware/validate.js';
import { contactFormSchema, projectFormSchema } from '../schemas/publicSchemas.js';
import { blogService } from '../services/blogService.js';
import { contactService } from '../services/contactService.js';
import { designBodyService } from '../services/designBodyService.js';
import { homeService } from '../services/homeService.js';
import { pagesService, type PageNode } from '../services/pagesService.js';
import { portfolioService } from '../services/portfolioService.js';
import { excerpt } from '../services/sanitizeService.js';

function wantsJson(req: Request): boolean {
  return (req.get('accept') ?? '').includes('application/json');
}

function setPageSeo(res: Response, page: PageNode, locale: LocaleCode): void {
  const settings = res.locals.settings as Settings;
  const seo = (res.locals.seo ?? {}) as Record<string, string>;
  const title = pickLocalized(page.seo.title, locale) || `${pickLocalized(page.title, locale)} | ${settings.siteName}`;
  const description =
    pickLocalized(page.seo.description, locale) ||
    pickLocalized(page.summary, locale) ||
    excerpt(pickLocalized(page.content, locale), 160) ||
    seo.description;
  res.locals.seo = {
    ...seo,
    title,
    description,
    keywords: pickLocalized(page.seo.keywords, locale) || seo.keywords,
    image: page.heroImage || seo.image
  };
}

export class PublicController {
  public static config(_req: Request, res: Response): void {
    res.json({ recaptchaSiteKey: env.RECAPTCHA_SITE_KEY });
  }

  public static async home(req: Request, res: Response): Promise<void> {
    const locale = localeFromRequest(req);
    const home = await homeService.get();
    const settings = res.locals.settings as Settings;
    const seo = (res.locals.seo ?? {}) as Record<string, string>;
    const slide = home.hero.slides[0];
    const blog = await blogService.read();
    const latestPosts = (await blogService.listPublished()).slice(0, 3).map((post) => ({
      ...post,
      href: localePath(`/blog/${blogPublicSlug(post.slug)}`, locale)
    }));
    res.locals.seo = {
      ...seo,
      title: pickLocalized(settings.seo?.defaultTitle, locale) || settings.siteName,
      description: pickLocalized(settings.seo?.defaultDescription, locale) || seo.description,
      image: slide?.image || seo.image
    };
    res.render('home', {
      home,
      latestPosts,
      blogIndex: blog.index,
      bodyClass: 'is-home'
    });
  }

  public static async page(req: Request, res: Response): Promise<void> {
    const locale = localeFromRequest(req);
    const pathNoLocale = stripLocalePrefix(req.path);
    const page = await pagesService.findPublishedByPath(pathNoLocale);
    if (!page) {
      const legacy = await PublicController.keyRedirect(pathNoLocale);
      if (legacy) {
        res.redirect(301, localePath(legacy, locale));
        return;
      }
      throw new NotFoundError(`No page exists at ${req.path}.`);
    }
    await PublicController.renderCmsPage(res, page, locale);
  }

  public static async blogIndex(req: Request, res: Response): Promise<void> {
    const locale = localeFromRequest(req);
    const file = await blogService.read();
    const posts = await blogService.listPublished();
    const settings = res.locals.settings as Settings;
    const seo = (res.locals.seo ?? {}) as Record<string, string>;
    res.locals.seo = {
      ...seo,
      title: pickLocalized(file.index.title, locale) || `Blog | ${settings.siteName}`,
      description: pickLocalized(file.index.description, locale) || seo.description
    };
    res.render('blog/index', {
      index: file.index,
      posts: posts.map((post) => ({
        ...post,
        publicSlug: blogPublicSlug(post.slug),
        href: localePath(`/blog/${blogPublicSlug(post.slug)}`, locale)
      })),
      bodyClass: 'is-blog'
    });
  }

  public static async blogPost(req: Request, res: Response): Promise<void> {
    const locale = localeFromRequest(req);
    const slug = String(req.params.slug ?? '');
    const post = await blogService.getBySlug(slug);
    if (!post) throw new NotFoundError(`No blog post exists at ${req.path}.`);
    const file = await blogService.read();
    const published = await blogService.listPublished();
    const currentIndex = published.findIndex((item) => item.id === post.id);
    const newer = currentIndex > 0 ? published[currentIndex - 1] : null;
    const older = currentIndex >= 0 && currentIndex < published.length - 1 ? published[currentIndex + 1] : null;
    const toNav = (item: (typeof published)[number] | null) =>
      item
        ? {
            title: item.title,
            href: localePath(`/blog/${blogPublicSlug(item.slug)}`, locale)
          }
        : null;
    const settings = res.locals.settings as Settings;
    const seo = (res.locals.seo ?? {}) as Record<string, string>;
    res.locals.seo = {
      ...seo,
      title: pickLocalized(post.pageTitle, locale) || `${pickLocalized(post.title, locale)} | ${settings.siteName}`,
      description: pickLocalized(post.description, locale) || pickLocalized(post.excerpt, locale) || seo.description,
      image: post.heroImage || seo.image
    };
    const recentPosts = published.slice(0, 8).map((item) => ({
      title: item.title,
      category: item.category,
      date: item.date,
      dateIso: item.dateIso,
      href: localePath(`/blog/${blogPublicSlug(item.slug)}`, locale),
      current: item.id === post.id
    }));
    res.render('blog/post', {
      index: file.index,
      post: {
        ...post,
        publicSlug: blogPublicSlug(post.slug),
        href: localePath(`/blog/${blogPublicSlug(post.slug)}`, locale)
      },
      previousStory: toNav(older),
      nextStory: toNav(newer),
      recentPosts,
      bodyClass: 'is-blog-post'
    });
  }

  public static async portfolio(req: Request, res: Response): Promise<void> {
    const locale = localeFromRequest(req);
    const file = await portfolioService.read();
    const sites = await portfolioService.listPublished();
    const settings = res.locals.settings as Settings;
    const seo = (res.locals.seo ?? {}) as Record<string, string>;
    const ui = file.ui ?? {};
    res.locals.seo = {
      ...seo,
      title: `Portfolio | ${settings.siteName}`,
      description: pickLocalized(ui.empty, locale) ? seo.description : seo.description
    };
    const categoryLabels = new Map(file.categories.map((category) => [category.id, pickLocalized(category.label, locale)]));
    res.render('portfolio', {
      ui,
      categories: file.categories,
      sites: sites.map((site) => ({
        ...site,
        nameLabel: pickLocalized(site.name, locale),
        descriptionLabel: pickLocalized(site.description, locale),
        categoryLabel: categoryLabels.get(site.category) || site.category,
        imageUrl: site.image || '',
        storyHref: site.blogSlug ? localePath(`/blog/${blogPublicSlug(site.blogSlug)}`, locale) : ''
      })),
      bodyClass: 'is-portfolio'
    });
  }

  public static async sitemap(req: Request, res: Response): Promise<void> {
    const baseUrl = resolveBaseUrl(req);
    const pages = (await pagesService.getPublishedTree()).flatMap(function flat(node): PageNode[] {
      return [node, ...node.children.flatMap(flat)];
    });
    const posts = await blogService.listPublished();
    const paths = new Set<string>([
      '/',
      '/blog',
      '/portfolio',
      ...pages.map((page) => page.url),
      ...posts.map((post) => `/blog/${blogPublicSlug(post.slug)}`)
    ]);
    const entries: string[] = [];
    for (const path of paths) {
      for (const locale of ['en', 'ar'] as const) {
        const loc = absoluteUrl(baseUrl, localePath(path, locale));
        entries.push(`  <url><loc>${loc}</loc></url>`);
      }
    }
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
      );
  }

  public static robots(req: Request, res: Response): void {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
  }

  public static async submitContact(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(contactFormSchema, { ...req.body, form: 'contact' });
    if (!parsed.ok) {
      if (wantsJson(req)) {
        res.status(400).json({ ok: false, error: Object.values(parsed.fields)[0] ?? 'Invalid input' });
        return;
      }
      throw new NotFoundError('Invalid form submission.');
    }
    try {
      await contactService.submitContact(parsed.data, { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' });
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Send failed';
      res.status(400).json({ ok: false, error: message });
    }
  }

  public static async submitProject(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(projectFormSchema, { ...req.body, form: 'project' });
    if (!parsed.ok) {
      res.status(400).json({ ok: false, error: Object.values(parsed.fields)[0] ?? 'Invalid input' });
      return;
    }
    try {
      await contactService.submitProject(parsed.data, { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' });
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Send failed';
      res.status(400).json({ ok: false, error: message });
    }
  }

  private static async renderCmsPage(res: Response, page: PageNode, locale: LocaleCode): Promise<void> {
    setPageSeo(res, page, locale);
    const designedBody = designBodyService.loadMain(page.url, locale);
    if (designedBody) {
      res.render('designed-page', {
        designedBody,
        bodyClass: `is-${page.key}`
      });
      return;
    }
    const gallery = await pagesService.getPageImages(page.id);
    const breadcrumbs = [
      { title: locale === 'ar' ? 'الرئيسية' : 'Home', url: localePath('/', locale) },
      ...page.ancestors.map((ancestor) => ({
        title: pickLocalized(ancestor.title, locale),
        url: localePath(ancestor.url, locale)
      })),
      { title: pickLocalized(page.title, locale), url: localePath(page.url, locale) }
    ];
    const isSection = page.kind === 'section' || (pickLocalized(page.content, locale).trim() === '' && page.children.length > 0);
    const view = page.kind === 'contact' ? 'contact' : page.kind === 'project' ? 'project' : isSection ? 'section' : 'page';
    res.render(view, {
      page,
      gallery,
      breadcrumbs,
      bodyClass: `is-${view}`
    });
  }

  private static async keyRedirect(requestPath: string): Promise<string | null> {
    const segments = requestPath.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (!last) return null;
    const page = await pagesService.findPublishedByKey(last.toLowerCase());
    return page && page.url !== requestPath ? page.url : null;
  }
}

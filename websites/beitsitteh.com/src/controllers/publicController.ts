import type { Request, Response } from 'express';
import { loadTransformConfig } from '../config/transform.js';
import type { Settings } from '../domain/models.js';
import { HttpError, NotFoundError } from '../errors/httpError.js';
import { resolveBaseUrl } from '../middleware/siteLocals.js';
import { safeParseFields } from '../middleware/validate.js';
import { contactFormSchema } from '../schemas/publicSchemas.js';
import { captchaService } from '../services/captchaService.js';
import { contactService } from '../services/contactService.js';
import { foodMenuService, type PublicMenuCategory } from '../services/foodMenuService.js';
import { homeService } from '../services/homeService.js';
import { pagesService, type PageNode } from '../services/pagesService.js';
import { excerpt } from '../services/sanitizeService.js';

interface MenuMomentGroup {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  categories: PublicMenuCategory[];
  totalItems: number;
}

const MENU_MOMENT_DEFINITIONS: Array<{
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  keys: string[];
}> = [
  {
    id: 'morning',
    titleAr: 'ترويقة',
    titleEn: 'Breakfast & Saj',
    subtitleAr: 'مناقيش، معجنات، مشروحة، صاج عالنار، سندويشات فطور، بيض وأطباق باردة',
    keys: ['manakish', 'mouajanat', 'mashrouha', 'breakfast-sandwiches', 'eggs', 'cold-platters', 'healthy-bites', 'saj']
  },
  {
    id: 'table',
    titleAr: 'لقمة ستّي',
    titleEn: "Grandmother's Kitchen",
    subtitleAr: 'سلطات، مازة باردة وساخنة، أطباق رئيسية، باستا، بيتزا، سندويشات وبرغر',
    keys: ['salads', 'cold-mezza', 'hot-section', 'platters', 'pasta', 'pizza', 'sandwiches', 'burgers']
  },
  {
    id: 'sweets',
    titleAr: 'مين عامل Diet؟',
    titleEn: 'Sweets & Shisha',
    subtitleAr: 'كريب وحلويات وأركيلة عالقعدة',
    keys: ['desserts', 'shisha']
  },
  {
    id: 'drinks',
    titleAr: 'بلّ ريقك',
    titleEn: 'Coffee, Drinks & Bar',
    subtitleAr: 'مشروبات باردة، قهوة وشاي، عرق، نبيذ لبناني ومشروبات السهرة',
    keys: ['cold-beverages', 'coffee', 'whiskey', 'arak', 'vodka', 'wine', 'liqueurs-beer']
  }
];

function groupMenuCategories(categories: PublicMenuCategory[]): MenuMomentGroup[] {
  const assigned = new Set<number>();
  const groups: MenuMomentGroup[] = [];

  for (const def of MENU_MOMENT_DEFINITIONS) {
    const matched = categories.filter((category) => def.keys.includes(category.key));
    matched.forEach((category) => assigned.add(category.id));
    if (matched.length > 0) {
      groups.push({
        id: def.id,
        titleAr: def.titleAr,
        titleEn: def.titleEn,
        subtitleAr: def.subtitleAr,
        categories: matched,
        totalItems: matched.reduce((sum, category) => sum + category.items.length, 0)
      });
    }
  }

  const remaining = categories.filter((category) => !assigned.has(category.id));
  if (remaining.length > 0) {
    groups.push({
      id: 'more',
      titleAr: 'أصناف إضافية',
      titleEn: 'More from the House',
      subtitleAr: 'أطباق وأقسام إضافية من مطبخ بيت ستي',
      categories: remaining,
      totalItems: remaining.reduce((sum, category) => sum + category.items.length, 0)
    });
  }

  return groups;
}

interface ContactFormState {
  values: Record<string, string>;
  errors: Record<string, string>;
  sent: boolean;
  message: string;
}

function emptyForm(sent = false): ContactFormState {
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

export class PublicController {
  public static async home(req: Request, res: Response): Promise<void> {
    const [home, menu] = await Promise.all([homeService.get(), foodMenuService.getPublished()]);
    res.render('home', {
      home,
      menuCategories: menu,
      menuGroups: groupMenuCategories(menu),
      totalMenuItems: menu.reduce((sum, category) => sum + category.items.length, 0),
      bodyClass: 'is-home',
      contactForm: emptyForm(req.query.sent === '1')
    });
  }

  public static async page(req: Request, res: Response): Promise<void> {
    const page = await pagesService.findPublishedByPath(req.path);
    if (!page) {
      const legacy = await PublicController.legacyRedirect(req.path);
      if (legacy) {
        res.redirect(301, legacy);
        return;
      }
      throw new NotFoundError(`No page exists at ${req.path}.`);
    }
    await PublicController.renderPage(res, page, emptyForm(req.query.sent === '1'));
  }

  public static async submitContact(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(contactFormSchema, req.body);
    if (!parsed.ok) {
      await PublicController.respondWithErrors(req, res, parsed.fields);
      return;
    }
    try {
      captchaService.verify(parsed.data.captcha, 'contact', req.ip ?? '');
      await contactService.submit(parsed.data, { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' });
    } catch (error) {
      if (error instanceof HttpError && error.fields) {
        await PublicController.respondWithErrors(req, res, error.fields);
        return;
      }
      throw error;
    }
    if (wantsJson(req)) {
      res.json({ success: true, message: (res.locals.settings as Settings).thankYouMessage });
      return;
    }
    const contactPage = await PublicController.contactPage();
    res.redirect(303, `${contactPage?.url ?? '/'}?sent=1#contact-form`);
  }

  public static async sitemap(req: Request, res: Response): Promise<void> {
    const baseUrl = resolveBaseUrl(req);
    const pages = (await pagesService.getPublishedTree()).flatMap(function flat(node): PageNode[] {
      return [node, ...node.children.flatMap(flat)];
    });
    const urls = [...new Set(['/', ...pages.map((page) => page.url)])];
    const body = urls
      .map((url) => `  <url><loc>${baseUrl}${url === '/' ? '/' : url}</loc></url>`)
      .join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  }

  public static robots(req: Request, res: Response): void {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
  }

  private static async respondWithErrors(req: Request, res: Response, fields: Record<string, string>): Promise<void> {
    const message = 'يرجى تصحيح الحقول المحددة.';
    if (wantsJson(req)) {
      res.status(422).json({ success: false, message, fields });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const key of ['name', 'email', 'company', 'phone', 'topic', 'message']) {
      const value = body[key];
      values[key] = typeof value === 'string' ? value : '';
    }
    res.status(422);
    const state = { values, errors: fields, sent: false, message };
    const page = await PublicController.contactPage();
    if (page) {
      await PublicController.renderPage(res, page, state);
      return;
    }
    const [home, menu] = await Promise.all([homeService.get(), foodMenuService.getPublished()]);
    res.render('home', {
      home,
      menuCategories: menu,
      menuGroups: groupMenuCategories(menu),
      totalMenuItems: menu.reduce((sum, category) => sum + category.items.length, 0),
      bodyClass: 'is-home',
      contactForm: state
    });
  }

  private static async contactPage(): Promise<PageNode | null> {
    const config = await loadTransformConfig();
    return pagesService.findPublishedByKey(config.legacy.contactPageKey);
  }

  private static async renderPage(res: Response, page: PageNode, contactForm: ContactFormState): Promise<void> {
    const published = await pagesService.inheritHeroForPublish(page);
    pageSeo(res, published);
    const [sectionRoot, gallery, menu] = await Promise.all([
      pagesService.getSectionRoot(published),
      pagesService.getPageImages(published.id),
      published.kind === 'menu' ? foodMenuService.getPublished() : Promise.resolve([])
    ]);
    const breadcrumbs = [{ title: 'الرئيسية', url: '/' }, ...published.ancestors, { id: published.id, title: published.title, url: published.url }];
    let view = published.kind === 'contact' ? 'contact' : published.kind === 'menu' ? 'menu' : published.kind === 'section' || (published.content.trim() === '' && published.children.length > 0) ? 'section' : 'page';
    if (published.key === 'about') {
      view = 'about';
    }
    res.locals.loadContactCaptcha = published.kind === 'contact';
    res.render(view, {
      page: published,
      sectionRoot,
      gallery,
      breadcrumbs,
      contactForm,
      menuCategories: menu,
      menuGroups: groupMenuCategories(menu),
      totalMenuItems: menu.reduce((sum, category) => sum + category.items.length, 0),
      bodyClass: `is-${view}`
    });
  }

  private static async legacyRedirect(requestPath: string): Promise<string | null> {
    const segments = requestPath.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (!last) {
      return null;
    }
    const page = await pagesService.findPublishedByKey(last.toLowerCase());
    return page && page.url !== requestPath ? page.url : null;
  }
}

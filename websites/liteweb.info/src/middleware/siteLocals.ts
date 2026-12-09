import type { Request } from 'express';
import { env } from '../config/env.js';
import { thumbUrl } from '../domain/media.js';
import type { LocaleCode, LocalizedString, MenuItem } from '../domain/models.js';
import { pickLocalized } from '../domain/models.js';
import { absoluteUrl, localeFromRequest, localePath, switchLocalePath, stripLocalePrefix } from '../lib/locale.js';
import { menusService } from '../services/menusService.js';
import { pagesService } from '../services/pagesService.js';
import { settingsService, whatsappChatUrl } from '../services/settingsService.js';
import { asyncHandler } from './asyncHandler.js';

export interface PublicMenuItem {
  id: string;
  title: string;
  url: string;
  current: boolean;
  children: PublicMenuItem[];
}

function localizeMenu(items: MenuItem[], locale: LocaleCode, currentPath: string): PublicMenuItem[] {
  const path = stripLocalePrefix(currentPath);
  return items.map((item) => {
    const url = localePath(item.url || '/', locale);
    const children = localizeMenu(item.children, locale, currentPath);
    const childCurrent = children.some((child) => child.current);
    const current = path === stripLocalePrefix(item.url) || childCurrent;
    return {
      id: item.id,
      title: pickLocalized(item.title, locale),
      url,
      current,
      children
    };
  });
}

async function withProductChildren(items: MenuItem[]): Promise<MenuItem[]> {
  const products = await pagesService.findPublishedByKey('products');
  if (!products || products.children.length === 0) return items;
  return items.map((item) => {
    if (item.url !== '/products' && item.id !== 'item-products') return item;
    if (item.children.length > 0) return item;
    return {
      ...item,
      children: products.children.map((child, index) => ({
        id: `product-${child.id}`,
        title: child.title,
        url: child.url,
        pageId: child.id,
        sort: (index + 1) * 10,
        active: true,
        children: []
      }))
    };
  });
}

export const siteLocals = asyncHandler(async (req, res, next) => {
  const locale = localeFromRequest(req);
  const [settings, mainRaw, footerRaw] = await Promise.all([
    settingsService.get(),
    menusService.getMain(),
    menusService.getFooter()
  ]);
  const mainMenu = localizeMenu(await withProductChildren(mainRaw), locale, req.path);
  const footerMenu = localizeMenu(footerRaw, locale, req.path);
  const baseUrl = resolveBaseUrl(req);
  const pathNoLocale = stripLocalePrefix(req.path);
  const enPath = localePath(pathNoLocale, 'en');
  const arPath = localePath(pathNoLocale, 'ar');

  res.locals.thumbUrl = thumbUrl;
  res.locals.settings = settings;
  res.locals.locale = locale;
  res.locals.dir = locale === 'ar' ? 'rtl' : 'ltr';
  res.locals.lang = locale;
  res.locals.t = (value: LocalizedString | undefined) => pickLocalized(value, locale);
  res.locals.localePath = (path: string) => localePath(path, locale);
  res.locals.switchLocalePath = (target: LocaleCode) => switchLocalePath(req.path, target);
  res.locals.mainMenu = mainMenu;
  res.locals.footerMenu = footerMenu;
  res.locals.currentPath = req.path;
  res.locals.pathNoLocale = pathNoLocale;
  res.locals.baseUrl = baseUrl;
  res.locals.year = new Date().getFullYear();
  res.locals.whatsappUrl = whatsappChatUrl(settings.whatsapp || settings.phone || '');
  res.locals.projectUrl = localePath('/start-a-project', locale);
  res.locals.contactUrl = localePath('/contact', locale);
  res.locals.hreflang = {
    en: absoluteUrl(baseUrl, enPath),
    ar: absoluteUrl(baseUrl, arPath),
    xDefault: absoluteUrl(baseUrl, enPath)
  };
  res.locals.seo = {
    title: pickLocalized(settings.seo?.defaultTitle, locale) || settings.siteName,
    description: pickLocalized(settings.seo?.defaultDescription, locale),
    keywords: '',
    image: settings.seoImage || settings.logo || '',
    canonical: absoluteUrl(baseUrl, localePath(pathNoLocale, locale))
  };
  next();
});

export function resolveBaseUrl(req: Request): string {
  const base = env.PUBLIC_BASE_URL ?? env.SITE_URL ?? `${req.protocol}://${req.get('host') ?? 'localhost'}`;
  return base.replace(/\/+$/, '');
}

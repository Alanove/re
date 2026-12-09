import type { Request } from 'express';
import type { LocaleCode, LocalizedString } from '../domain/models.js';
import { pickLocalized } from '../domain/models.js';

export function localeFromRequest(req: Request): LocaleCode {
  if (req.path === '/ar' || req.path.startsWith('/ar/')) return 'ar';
  return 'en';
}

export function stripLocalePrefix(requestPath: string): string {
  if (requestPath === '/ar' || requestPath === '/ar/') return '/';
  if (requestPath.startsWith('/ar/')) {
    const rest = requestPath.slice(3);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return requestPath.startsWith('/') ? requestPath : `/${requestPath}`;
}

export function localePath(path: string, locale: LocaleCode): string {
  const normalized = path === '' ? '/' : path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') return normalized === '/ar' ? '/' : normalized;
  if (normalized === '/') return '/ar';
  if (normalized.startsWith('/ar/') || normalized === '/ar') return normalized;
  return `/ar${normalized}`;
}

export function switchLocalePath(requestPath: string, target: LocaleCode): string {
  return localePath(stripLocalePrefix(requestPath), target);
}

export function t(value: LocalizedString | undefined, locale: LocaleCode): string {
  return pickLocalized(value, locale);
}

export function absoluteUrl(baseUrl: string, pathOrUrl: string): string {
  if (!pathOrUrl) return baseUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${baseUrl}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function blogPublicSlug(slug: string): string {
  return slug.startsWith('blog-') ? slug.slice(5) : slug;
}

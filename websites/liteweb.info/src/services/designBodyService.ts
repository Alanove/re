import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config/paths.js';
import type { LocaleCode } from '../domain/models.js';
import { localePath } from '../lib/locale.js';

/** Map extensionless public paths to legacy html filenames under html/ and html/ar/. */
const PATH_TO_FILE: Record<string, string> = {
  '/about': 'about.html',
  '/services': 'services.html',
  '/how-we-work': 'how-we-work.html',
  '/products': 'products.html',
  '/pricing': 'pricing.html',
  '/contact': 'contact.html',
  '/start-a-project': 'start-a-project.html',
  '/products/company-website': 'product-company-website.html',
  '/products/e-commerce': 'product-e-commerce.html',
  '/products/listings-platform': 'product-listings-platform.html',
  '/products/erp': 'product-erp.html',
  '/products/accounting': 'product-accounting.html',
  '/products/family-finance': 'product-family-finance.html',
  '/products/compound-manager': 'product-compound-manager.html',
  '/products/hospital-management': 'product-hospital-management.html',
  '/products/mobile-apps': 'product-mobile-apps.html',
  '/products/local-ai': 'product-local-ai.html',
  '/products/ai-agents': 'product-ai-agents.html',
  '/products/custom-software': 'product-custom-software.html'
};

const HTML_HREF_TO_PATH: Record<string, string> = {
  'index.html': '/',
  'about.html': '/about',
  'services.html': '/services',
  'how-we-work.html': '/how-we-work',
  'products.html': '/products',
  'pricing.html': '/pricing',
  'contact.html': '/contact',
  'start-a-project.html': '/start-a-project',
  'portfolio.html': '/portfolio',
  'blog.html': '/blog',
  'product-company-website.html': '/products/company-website',
  'product-e-commerce.html': '/products/e-commerce',
  'product-listings-platform.html': '/products/listings-platform',
  'product-erp.html': '/products/erp',
  'product-accounting.html': '/products/accounting',
  'product-family-finance.html': '/products/family-finance',
  'product-compound-manager.html': '/products/compound-manager',
  'product-hospital-management.html': '/products/hospital-management',
  'product-mobile-apps.html': '/products/mobile-apps',
  'product-local-ai.html': '/products/local-ai',
  'product-ai-agents.html': '/products/ai-agents',
  'product-custom-software.html': '/products/custom-software',
  'blog-antonios-couture.html': '/blog/antonios-couture',
  'blog-the-ai-social-feed.html': '/blog/the-ai-social-feed'
};

function rewriteAssetUrls(html: string): string {
  return html
    .replace(/(src|href)="images\//gi, '$1="/images/')
    .replace(/(src|href)="css\//gi, '$1="/css/')
    .replace(/(src|href)="js\//gi, '$1="/js/')
    .replace(/(src|href)="\.\.\/images\//gi, '$1="/images/')
    .replace(/(src|href)="\.\.\/css\//gi, '$1="/css/')
    .replace(/(src|href)="\.\.\/js\//gi, '$1="/js/');
}

function rewritePageLinks(html: string, locale: LocaleCode): string {
  let out = html;
  for (const [file, target] of Object.entries(HTML_HREF_TO_PATH)) {
    const href = localePath(target, locale);
    const patterns = [
      new RegExp(`(href)=(["'])(?:\\.\\./)?${file.replace('.', '\\.')}\\2`, 'gi'),
      new RegExp(`(href)=(["'])(?:\\.\\./)?${file.replace('.', '\\.')}(\\?[^"']*)\\2`, 'gi')
    ];
    out = out.replace(patterns[0], `$1=$2${href}$2`);
    out = out.replace(patterns[1], (_m, attr, q, query) => `${attr}=${q}${href}${query}${q}`);
  }
  // portfolio.html?category=x and blog post leftovers
  out = out.replace(/href=(["'])portfolio\.html(\?[^"']*)\1/gi, (_m, q, query) => `href=${q}${localePath('/portfolio', locale)}${query}${q}`);
  out = out.replace(/href=(["'])(?:\.\.\/)?ar\/([^"']+)\1/gi, (_m, q, rest) => {
    const clean = String(rest).replace(/\.html$/i, '');
    return `href=${q}/ar/${clean}${q}`;
  });
  return out;
}

function extractMainInner(html: string): string | null {
  const match = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  return match?.[1]?.trim() ?? null;
}

export class DesignBodyService {
  public resolveFile(requestPath: string): string | null {
    return PATH_TO_FILE[requestPath] ?? null;
  }

  public loadMain(requestPath: string, locale: LocaleCode): string | null {
    const file = this.resolveFile(requestPath);
    if (!file) return null;
    const candidates =
      locale === 'ar'
        ? [path.join(PATHS.html, 'ar', file), path.join(PATHS.html, file)]
        : [path.join(PATHS.html, file)];
    for (const candidate of candidates) {
      if (!existsSync(candidate)) continue;
      const raw = readFileSync(candidate, 'utf8');
      const main = extractMainInner(raw);
      if (!main) continue;
      return rewritePageLinks(rewriteAssetUrls(main), locale);
    }
    return null;
  }
}

export const designBodyService = new DesignBodyService();

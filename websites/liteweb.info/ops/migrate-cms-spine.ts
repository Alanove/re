/**
 * One-shot: keyed pages.json blobs → reindia-style pages array + home.json + menus.json.
 * Usage: npx tsx ops/migrate-cms-spine.ts
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');

type Loc = { en: string; ar: string };
const loc = (en = '', ar = ''): Loc => ({ en, ar });
const pick = (v: unknown): Loc => {
  if (v && typeof v === 'object' && 'en' in v) {
    const record = v as Record<string, unknown>;
    const en = typeof record.en === 'string' ? record.en : '';
    const ar = typeof record.ar === 'string' ? record.ar : '';
    return loc(en, ar);
  }
  if (typeof v === 'string') return loc(v, v);
  return loc();
};

function htmlFromSection(section: Record<string, unknown>): Loc {
  const heading = pick(section.heading || section.heroTitle || section.title);
  const lead = pick(section.lead || section.heroLead || section.description);
  const partsEn: string[] = [];
  const partsAr: string[] = [];
  if (heading.en) partsEn.push(`<h2>${heading.en}</h2>`);
  if (heading.ar) partsAr.push(`<h2>${heading.ar}</h2>`);
  if (lead.en) partsEn.push(`<p>${lead.en}</p>`);
  if (lead.ar) partsAr.push(`<p>${lead.ar}</p>`);

  for (const [key, value] of Object.entries(section)) {
    if (['title', 'description', 'crumb', 'heading', 'lead', 'heroTitle', 'heroLead', 'heroAlt', 'heroEyebrow'].includes(key)) {
      continue;
    }
    if (value && typeof value === 'object' && !Array.isArray(value) && 'en' in value) {
      const l = pick(value);
      if (l.en && l.en.length > 40) partsEn.push(`<p>${l.en}</p>`);
      if (l.ar && l.ar.length > 40) partsAr.push(`<p>${l.ar}</p>`);
    }
  }
  return loc(partsEn.join('\n') || lead.en, partsAr.join('\n') || lead.ar);
}

const PAGE_MAP: { blobKey: string; key: string; slug: string; kind: string; parentKey?: string; sort: number }[] = [
  { blobKey: 'about', key: 'about', slug: 'about', kind: 'page', sort: 10 },
  { blobKey: 'services', key: 'services', slug: 'services', kind: 'page', sort: 20 },
  { blobKey: 'howWeWork', key: 'how-we-work', slug: 'how-we-work', kind: 'page', sort: 30 },
  { blobKey: 'products', key: 'products', slug: 'products', kind: 'section', sort: 40 },
  { blobKey: 'productEcommerce', key: 'product-e-commerce', slug: 'e-commerce', kind: 'page', parentKey: 'products', sort: 10 },
  { blobKey: 'productListings', key: 'product-listings', slug: 'listings-platform', kind: 'page', parentKey: 'products', sort: 20 },
  { blobKey: 'productErp', key: 'product-erp', slug: 'erp', kind: 'page', parentKey: 'products', sort: 30 },
  { blobKey: 'productAccounting', key: 'product-accounting', slug: 'accounting', kind: 'page', parentKey: 'products', sort: 40 },
  { blobKey: 'productFamilyFinance', key: 'product-family-finance', slug: 'family-finance', kind: 'page', parentKey: 'products', sort: 50 },
  { blobKey: 'productCompound', key: 'product-compound', slug: 'compound-manager', kind: 'page', parentKey: 'products', sort: 60 },
  { blobKey: 'productHospital', key: 'product-hospital', slug: 'hospital-management', kind: 'page', parentKey: 'products', sort: 70 },
  { blobKey: 'productMobile', key: 'product-mobile', slug: 'mobile-apps', kind: 'page', parentKey: 'products', sort: 80 },
  { blobKey: 'productLocalAi', key: 'product-local-ai', slug: 'local-ai', kind: 'page', parentKey: 'products', sort: 90 },
  { blobKey: 'productCustom', key: 'product-custom', slug: 'custom-software', kind: 'page', parentKey: 'products', sort: 100 },
  { blobKey: 'pricing', key: 'pricing', slug: 'pricing', kind: 'page', sort: 50 },
  { blobKey: 'contact', key: 'contact', slug: 'contact', kind: 'contact', sort: 60 },
  { blobKey: 'project', key: 'start-a-project', slug: 'start-a-project', kind: 'project', sort: 70 },
  { blobKey: 'notFound', key: 'not-found', slug: 'not-found', kind: 'footer', sort: 999 }
];

function main(): void {
  const pagesPath = path.join(dataDir, 'pages.json');
  const settingsPath = path.join(dataDir, 'settings.json');
  const raw = JSON.parse(readFileSync(pagesPath, 'utf8')) as Record<string, Record<string, unknown>>;
  const settings = JSON.parse(readFileSync(settingsPath, 'utf8')) as {
    nav?: Record<string, Loc>;
    seo?: { defaultTitle?: Loc; defaultDescription?: Loc };
  };

  const backup = path.join(dataDir, 'pages.blob-backup.json');
  if (!existsSync(backup)) {
    copyFileSync(pagesPath, backup);
    console.info('Backed up pages.json → pages.blob-backup.json');
  }

  const now = new Date().toISOString();
  const idByKey = new Map<string, number>();
  let nextId = 1;
  for (const row of PAGE_MAP) {
    idByKey.set(row.key, nextId++);
  }

  const pages = PAGE_MAP.map((row) => {
    const section = raw[row.blobKey] || {};
    const title = pick(section.title || section.heading || section.crumb);
    const header = pick(section.heading || section.heroTitle || section.title);
    const summary = pick(section.lead || section.heroLead || section.description);
    const content = htmlFromSection(section);
    return {
      id: idByKey.get(row.key)!,
      key: row.key,
      parentId: row.parentKey ? idByKey.get(row.parentKey)! : null,
      slug: row.slug,
      title,
      header,
      summary,
      content,
      status: row.kind === 'footer' ? 'draft' : 'published',
      kind: row.kind,
      sort: row.sort,
      icon: '',
      heroImage: '',
      heroVideo: '',
      seo: {
        title: pick(section.title),
        description: pick(section.description),
        keywords: loc()
      },
      createdAt: now,
      updatedAt: now
    };
  });

  const homeBlob = raw.home || {};
  const stats = Array.isArray(homeBlob.stats) ? homeBlob.stats : [];
  const productCards = Array.isArray(homeBlob.productCards) ? homeBlob.productCards : [];

  const home = {
    hero: {
      enabled: true,
      eyebrow: pick(homeBlob.heroEyebrow),
      slides: [
        {
          title: pick(homeBlob.heroTitle),
          text: pick(homeBlob.heroLead),
          image: '/images/hero-home.jpg',
          primaryCta: { label: pick(homeBlob.startCta), url: '/start-a-project' },
          secondaryCta: { label: pick(homeBlob.viewPortfolio), url: '/portfolio' }
        }
      ]
    },
    stats: {
      enabled: true,
      items: stats.map((item: { value?: unknown; label?: unknown }) => ({
        value: pick(item.value),
        label: pick(item.label)
      }))
    },
    products: {
      enabled: true,
      eyebrow: pick(homeBlob.productsEyebrow),
      title: pick(homeBlob.productsTitle),
      lead: pick(homeBlob.productsLead),
      cards: productCards.slice(0, 12).map((card: Record<string, unknown>) => ({
        title: pick(card.title),
        text: pick(card.text || card.description),
        href: pick(card.href).en || '/products',
        icon: pick(card.icon).en || 'web'
      }))
    },
    about: {
      enabled: true,
      title: pick(homeBlob.whyTitle || homeBlob.aboutTitle),
      lead: pick(homeBlob.whyLead || homeBlob.aboutLead),
      text: pick(homeBlob.whyText || homeBlob.aboutText),
      image: '',
      cta: { label: pick(homeBlob.viewPortfolio), url: '/about' }
    },
    cta: {
      enabled: true,
      title: pick(homeBlob.ctaTitle),
      text: pick(homeBlob.ctaLead || homeBlob.ctaText),
      primary: { label: pick(homeBlob.ctaConsult || homeBlob.startCta), url: '/start-a-project' },
      secondary: { label: pick(homeBlob.ctaQuote || homeBlob.contactCta), url: '/contact' }
    },
    updatedAt: now
  };

  const nav = settings.nav || {};
  const pageId = (slug: string) => pages.find((p) => p.slug === slug && !p.parentId)?.id ?? null;

  const menus = [
    {
      id: 'main',
      name: 'Main navigation',
      description: 'Header menu',
      items: [
        { id: 'item-home', title: pick(nav.home) || loc('Home', 'الرئيسية'), url: '/', pageId: null, sort: 10, active: true, children: [] },
        { id: 'item-about', title: pick(nav.about) || loc('About', 'من نحن'), url: '/about', pageId: pageId('about'), sort: 20, active: true, children: [] },
        { id: 'item-products', title: pick(nav.products) || loc('Products', 'المنتجات'), url: '/products', pageId: pageId('products'), sort: 30, active: true, children: [] },
        { id: 'item-services', title: pick(nav.services) || loc('Services', 'الخدمات'), url: '/services', pageId: pageId('services'), sort: 40, active: true, children: [] },
        { id: 'item-portfolio', title: pick(nav.portfolio) || loc('Portfolio', 'أعمالنا'), url: '/portfolio', pageId: null, sort: 50, active: true, children: [] },
        { id: 'item-blog', title: pick(nav.blog) || loc('Blog', 'المدوّنة'), url: '/blog', pageId: null, sort: 60, active: true, children: [] },
        { id: 'item-pricing', title: pick(nav.pricing) || loc('Pricing', 'الأسعار'), url: '/pricing', pageId: pageId('pricing'), sort: 70, active: true, children: [] },
        { id: 'item-contact', title: pick(nav.contact) || loc('Contact', 'اتصل بنا'), url: '/contact', pageId: pageId('contact'), sort: 80, active: true, children: [] }
      ]
    },
    {
      id: 'footer',
      name: 'Footer links',
      description: 'Footer quick links',
      items: [
        { id: 'ft-about', title: pick(nav.about) || loc('About', 'من نحن'), url: '/about', pageId: pageId('about'), sort: 10, active: true, children: [] },
        { id: 'ft-products', title: pick(nav.products) || loc('Products', 'المنتجات'), url: '/products', pageId: pageId('products'), sort: 20, active: true, children: [] },
        { id: 'ft-blog', title: pick(nav.blog) || loc('Blog', 'المدوّنة'), url: '/blog', pageId: null, sort: 30, active: true, children: [] },
        { id: 'ft-contact', title: pick(nav.contact) || loc('Contact', 'اتصل بنا'), url: '/contact', pageId: pageId('contact'), sort: 40, active: true, children: [] },
        {
          id: 'ft-project',
          title: pick(nav.startProject) || loc('Start a Project', 'ابدأ مشروعًا'),
          url: '/start-a-project',
          pageId: pageId('start-a-project'),
          sort: 50,
          active: true,
          children: []
        }
      ]
    }
  ];

  const redirects = [
    { from: '/index.html', to: '/' },
    { from: '/ar/index.html', to: '/ar' },
    { from: '/about.html', to: '/about' },
    { from: '/ar/about.html', to: '/ar/about' },
    { from: '/services.html', to: '/services' },
    { from: '/ar/services.html', to: '/ar/services' },
    { from: '/how-we-work.html', to: '/how-we-work' },
    { from: '/ar/how-we-work.html', to: '/ar/how-we-work' },
    { from: '/products.html', to: '/products' },
    { from: '/ar/products.html', to: '/ar/products' },
    { from: '/pricing.html', to: '/pricing' },
    { from: '/ar/pricing.html', to: '/ar/pricing' },
    { from: '/contact.html', to: '/contact' },
    { from: '/ar/contact.html', to: '/ar/contact' },
    { from: '/start-a-project.html', to: '/start-a-project' },
    { from: '/ar/start-a-project.html', to: '/ar/start-a-project' },
    { from: '/blog.html', to: '/blog' },
    { from: '/ar/blog.html', to: '/ar/blog' },
    { from: '/portfolio.html', to: '/portfolio' },
    { from: '/ar/portfolio.html', to: '/ar/portfolio' },
    { from: '/product-e-commerce.html', to: '/products/e-commerce' },
    { from: '/ar/product-e-commerce.html', to: '/ar/products/e-commerce' },
    { from: '/product-company-website.html', to: '/products' },
    { from: '/product-listings-platform.html', to: '/products/listings-platform' },
    { from: '/product-erp.html', to: '/products/erp' },
    { from: '/product-accounting.html', to: '/products/accounting' },
    { from: '/product-family-finance.html', to: '/products/family-finance' },
    { from: '/product-compound-manager.html', to: '/products/compound-manager' },
    { from: '/product-hospital-management.html', to: '/products/hospital-management' },
    { from: '/product-mobile-apps.html', to: '/products/mobile-apps' },
    { from: '/product-local-ai.html', to: '/products/local-ai' },
    { from: '/product-custom-software.html', to: '/products/custom-software' },
    { from: '/product-ai-agents.html', to: '/products/custom-software' }
  ];

  writeFileSync(path.join(dataDir, 'pages.json'), `${JSON.stringify(pages, null, 2)}\n`);
  writeFileSync(path.join(dataDir, 'home.json'), `${JSON.stringify(home, null, 2)}\n`);
  writeFileSync(path.join(dataDir, 'menus.json'), `${JSON.stringify(menus, null, 2)}\n`);
  writeFileSync(path.join(dataDir, 'page-images.json'), '[]\n');
  writeFileSync(path.join(dataDir, 'redirects.json'), `${JSON.stringify(redirects, null, 2)}\n`);
  console.info(`Migrated ${pages.length} pages, home sections, menus, redirects.`);
}

main();

import { z } from 'zod';
import { db } from '../../src/config/database';

export const MOSAIC_SLUGS = ['cigarettes', 'cigars', 'shisha', 'spirits', 'wines', 'gifts'] as const;
export const SECTION_TYPES = ['slider', 'products', 'mosaic', 'testimonials', 'blog'] as const;
export type SectionType = (typeof SECTION_TYPES)[number];
export type ProductSource = 'featured' | 'newest' | 'on_sale' | 'category';

export const DEFAULT_QUOTES = [
  { quote: 'Top service w 3endon min kill chi! El talbiyeh kenet sahle, w el delivery 3al waqt. Ra7 del itlob men hon akid!', name: 'Nabil H.' },
  { quote: 'Great prices and super reliable delivery! Highly recommended!', name: 'Jad K.' },
  { quote: 'I recently discovered drinks4lessonline, and I couldn’t be happier! The website is easy to navigate, with a great selection of products and amazing prices. Definitely my go-to for tobacco and beverages.', name: 'Rania R.' },
  { quote: 'Service kan kteer ra2e! Wide selection of tobacco w mashroobat, w el delivery ken serii3.', name: 'Joe M.' },
  { quote: 'Se3r momtaz', name: 'Bassel D.' }
];

const LIVE_FEATURED_ORDER = [
  'jw-red-75cl-j-w-black-20cl-free',
  'chivas-regal-12y-old-75cl-40-degree',
  'easy-drink-cosmopolitan-12500-ml',
  'jw-black-75cl-12y-j-w-black-20cl-free',
  'jagermeister-70cl-vol-35',
  'arak-ksara-75cl',
  'black-white-75cl',
  'william-lawsons-whisky-75-cl',
  'ballantines-75cl',
  'bells-original-1-litre',
  'chanceler-121l',
  'arak-brun-70cl',
  'haig-gold-label-old-70-cl',
  'clan-macgregor-1-l',
  'grants-triple-wood-75cl'
];

const linkSchema = z.string().trim().max(500).refine((value) => {
  if (!value) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}, 'Use a site path such as /our-categories, or a full http(s) URL.');

export const productsConfigSchema = z.object({
  eyebrow: z.string().trim().max(80).default('FEATURED'),
  title: z.string().trim().min(1).max(120),
  buttonLabel: z.string().trim().max(80).default('SHOP NOW'),
  buttonLink: linkSchema.default('/our-categories'),
  source: z.enum(['featured', 'newest', 'on_sale', 'category']),
  categoryId: z.union([z.null(), z.coerce.number().int().positive()]).optional(),
  limit: z.coerce.number().int().min(1).max(24).default(15)
}).superRefine((value, ctx) => {
  if (value.source === 'category' && !value.categoryId) {
    ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Choose a category.' });
  }
});

export const mosaicConfigSchema = z.object({
  tiles: z.array(z.object({
    slug: z.enum(MOSAIC_SLUGS),
    label: z.string().trim().min(1).max(40)
  })).length(6)
}).superRefine((value, ctx) => {
  const slugs = value.tiles.map((tile) => tile.slug);
  if (new Set(slugs).size !== MOSAIC_SLUGS.length || MOSAIC_SLUGS.some((slug) => !slugs.includes(slug))) {
    ctx.addIssue({ code: 'custom', path: ['tiles'], message: 'The mosaic keeps the six current categories.' });
  }
});

export const testimonialsConfigSchema = z.object({
  quotes: z.array(z.object({
    quote: z.string().trim().min(1).max(1000),
    name: z.string().trim().min(1).max(80)
  })).min(1).max(20)
});

export const blogConfigSchema = z.object({
  limit: z.coerce.number().int().min(1).max(6).default(3),
  continueLabel: z.string().trim().min(1).max(80).default('CONTINUE READING')
});

export const salePageSchema = z.object({
  saleTitle: z.string().trim().max(255).default('Sale'),
  saleMetaTitle: z.string().trim().max(255).default(''),
  saleMetaDescription: z.string().trim().max(500).default('')
});

export interface HomeSection {
  id: number;
  type: SectionType;
  sortOrder: number;
  isEnabled: boolean;
  config: Record<string, unknown>;
}

export function defaultConfig(type: SectionType): Record<string, unknown> {
  switch (type) {
    case 'slider':
      return {};
    case 'products':
      return {
        eyebrow: 'FEATURED',
        title: 'PRODUCTS',
        buttonLabel: 'SHOP NOW',
        buttonLink: '/our-categories',
        source: 'featured',
        categoryId: null,
        limit: 15
      };
    case 'mosaic':
      return {
        tiles: MOSAIC_SLUGS.map((slug) => ({ slug, label: slug.toUpperCase() }))
      };
    case 'testimonials':
      return { quotes: DEFAULT_QUOTES.map((item) => ({ ...item })) };
    case 'blog':
      return { limit: 3, continueLabel: 'CONTINUE READING' };
    default:
      return {};
  }
}

export function sectionLabel(section: Pick<HomeSection, 'type' | 'config'>): string {
  if (section.type === 'products') {
    const title = String(section.config.title || 'Products');
    const source = String(section.config.source || 'featured');
    const sourceLabel = source === 'on_sale' ? 'on sale' : source === 'newest' ? 'newest' : source === 'category' ? 'category' : 'featured';
    return `Products — ${title} (${sourceLabel})`;
  }
  if (section.type === 'slider') return 'Slider';
  if (section.type === 'mosaic') return 'Category mosaic';
  if (section.type === 'testimonials') return 'Testimonials';
  return 'Blog';
}

function parseConfig(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

interface SectionRow {
  id: number;
  type: string;
  sort_order: number;
  is_enabled: number | boolean;
  config: unknown;
}

function mapRow(row: SectionRow): HomeSection {
  const type = SECTION_TYPES.includes(row.type as SectionType) ? row.type as SectionType : 'products';
  return {
    id: Number(row.id),
    type,
    sortOrder: Number(row.sort_order),
    isEnabled: row.is_enabled === true || Number(row.is_enabled) === 1,
    config: { ...defaultConfig(type), ...parseConfig(row.config) }
  };
}

export class HomePageSectionService {
  private static instance: HomePageSectionService;
  private storefrontCache: { data: any[] | null; expires: number } = { data: null, expires: 0 };
  private readonly STOREFRONT_CACHE_TTL_MS = 60_000;

  public static getInstance(): HomePageSectionService {
    if (!HomePageSectionService.instance) {
      HomePageSectionService.instance = new HomePageSectionService();
    }
    return HomePageSectionService.instance;
  }

  /** Drop the resolved homepage cache (admin saves, slider edits, product changes). */
  public invalidateStorefrontCache(): void {
    this.storefrontCache = { data: null, expires: 0 };
  }

  public async ensureTable(): Promise<void> {
    await db.query(`
      CREATE TABLE IF NOT EXISTS home_page_blocks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        type VARCHAR(32) NOT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        is_enabled TINYINT(1) NOT NULL DEFAULT 1,
        config JSON NOT NULL,
        INDEX idx_home_blocks_order (sort_order, id)
      )
    `);
    await db.query("SELECT GET_LOCK('d4l_home_page_blocks', 15)");
    try {
      const [rows] = await db.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM home_page_blocks');
      if (Number(rows[0]?.cnt || 0) === 0) {
        const seed: SectionType[] = ['slider', 'products', 'mosaic', 'testimonials', 'blog'];
        for (let i = 0; i < seed.length; i++) {
          await db.query(
            'INSERT INTO home_page_blocks (type, sort_order, is_enabled, config) VALUES (?, ?, 1, ?)',
            [seed[i], i, JSON.stringify(defaultConfig(seed[i]))]
          );
        }
      }
      // A boot request and the first page load can both pass the empty check.
      // Those copies share type and sort order; a later section gets its own order.
      await db.query(`
        DELETE b FROM home_page_blocks b
        INNER JOIN home_page_blocks keep
          ON keep.type = b.type AND keep.sort_order = b.sort_order AND keep.id < b.id
      `);
    } finally {
      await db.query("SELECT RELEASE_LOCK('d4l_home_page_blocks')");
    }
  }

  public async list(): Promise<HomeSection[]> {
    await this.ensureTable();
    const [rows] = await db.query<SectionRow>(
      'SELECT id, type, sort_order, is_enabled, config FROM home_page_blocks ORDER BY sort_order ASC, id ASC'
    );
    return (rows || []).map(mapRow);
  }

  public async getById(id: number): Promise<HomeSection | null> {
    await this.ensureTable();
    const [rows] = await db.query<SectionRow>(
      'SELECT id, type, sort_order, is_enabled, config FROM home_page_blocks WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  public async add(type: SectionType): Promise<number> {
    const sections = await this.list();
    if (type === 'slider' && sections.some((section) => section.type === 'slider')) {
      throw new Error('The homepage already has a slider section.');
    }
    const sortOrder = sections.reduce((max, section) => Math.max(max, section.sortOrder), -1) + 1;
    const [result] = await db.query<any>(
      'INSERT INTO home_page_blocks (type, sort_order, is_enabled, config) VALUES (?, ?, 1, ?)',
      [type, sortOrder, JSON.stringify(defaultConfig(type))]
    );
    this.invalidateStorefrontCache();
    return Number((result as { insertId?: number }).insertId);
  }

  public async save(id: number, config: object, isEnabled: boolean): Promise<void> {
    await db.query(
      'UPDATE home_page_blocks SET config = ?, is_enabled = ? WHERE id = ?',
      [JSON.stringify(config), isEnabled ? 1 : 0, id]
    );
    this.invalidateStorefrontCache();
  }

  public async setEnabled(id: number, isEnabled: boolean): Promise<void> {
    await db.query('UPDATE home_page_blocks SET is_enabled = ? WHERE id = ?', [isEnabled ? 1 : 0, id]);
    this.invalidateStorefrontCache();
  }

  public async remove(id: number): Promise<void> {
    await db.query('DELETE FROM home_page_blocks WHERE id = ?', [id]);
    this.invalidateStorefrontCache();
  }

  public async reorder(ids: number[]): Promise<void> {
    for (let i = 0; i < ids.length; i++) {
      await db.query('UPDATE home_page_blocks SET sort_order = ? WHERE id = ?', [i, ids[i]]);
    }
    this.invalidateStorefrontCache();
  }

  public async resolveForStorefront(): Promise<any[]> {
    if (this.storefrontCache.data && Date.now() < this.storefrontCache.expires) {
      return this.storefrontCache.data;
    }
    const sections = (await this.list()).filter((section) => section.isEnabled);
    const needsSlides = sections.some((section) => section.type === 'slider');
    const needsProducts = sections.some((section) => section.type === 'products');
    const needsMosaic = sections.some((section) => section.type === 'mosaic');
    const needsBlog = sections.some((section) => section.type === 'blog');

    const sliderService = (await import('./sliderService')).SliderService.getInstance();
    const productService = (await import('../../src/services/productService')).default;
    const categoryService = (await import('../../src/services/categoryService')).default;
    const pagesService = (await import('./pagesService')).PagesService.getInstance();

    let slides: any[] = [];
    if (needsSlides) {
      sliderService.reloadData();
      slides = await sliderService.getActiveSlides();
    }

    let categories: any[] = [];
    if (needsMosaic || needsProducts) {
      categories = await categoryService.getCategoryTree();
    }

    const rendered = [];
    for (const section of sections) {
      try {
      if (section.type === 'slider') {
        rendered.push({ ...section, slides });
        continue;
      }
      if (section.type === 'products') {
        const config = productsConfigSchema.parse(section.config);
        const products = await this.loadProducts(productService, config);
        rendered.push({ ...section, config, products });
        continue;
      }
      if (section.type === 'mosaic') {
        const config = mosaicConfigSchema.parse(section.config);
        const bySlug: Record<string, any> = {};
        categories.forEach((category) => { bySlug[String(category.slug).toLowerCase()] = category; });
        const tiles = config.tiles.map((tile) => {
          const category = bySlug[tile.slug];
          return {
            slug: tile.slug,
            label: tile.label,
            href: `/shop/category/${tile.slug}`,
            image: (category && (category.image_url || category.thumb_url))
              ? (category.image_url || category.thumb_url)
              : `/images/d4l/cat-${tile.slug}.webp`
          };
        });
        rendered.push({ ...section, config, tiles });
        continue;
      }
      if (section.type === 'testimonials') {
        const config = testimonialsConfigSchema.parse(section.config);
        rendered.push({ ...section, config, quotes: config.quotes });
        continue;
      }
      if (section.type === 'blog') {
        const config = blogConfigSchema.parse(section.config);
        let posts: any[] = [];
        try {
          const blogRes = await pagesService.getPagesWithPagination({
            page: 1,
            itemsPerPage: config.limit,
            status: 'published',
            tag: 'blog'
          });
          posts = blogRes.pages || [];
        } catch {
          posts = [];
        }
        rendered.push({ ...section, config, posts });
      }
      } catch (error) {
        console.error('Skipping homepage section', section.id, error);
      }
    }
    this.storefrontCache = {
      data: rendered,
      expires: Date.now() + this.STOREFRONT_CACHE_TTL_MS
    };
    return rendered;
  }

  private async loadProducts(productService: any, config: z.infer<typeof productsConfigSchema>): Promise<any[]> {
    const filters: Record<string, unknown> = {
      is_active: true,
      status: 'published',
      page: 1,
      limit: config.source === 'featured' ? Math.max(config.limit, 20) : config.limit,
      sort_by: 'created_at',
      sort_order: 'DESC'
    };
    if (config.source === 'featured') filters.is_featured = true;
    if (config.source === 'on_sale') filters.on_sale = true;
    if (config.source === 'category' && config.categoryId) filters.category_id = config.categoryId;
    const result = await productService.getProducts(filters);
    let products = result.products || [];
    if (config.source === 'featured') {
      products = products
        .sort((a: any, b: any) => {
          const ai = LIVE_FEATURED_ORDER.indexOf(String(a.slug));
          const bi = LIVE_FEATURED_ORDER.indexOf(String(b.slug));
          return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
        })
        .slice(0, config.limit);
    }
    await productService.attachColorOptionsForListing(products);
    return products;
  }
}

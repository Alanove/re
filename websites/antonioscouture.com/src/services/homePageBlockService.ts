import { db } from '../config/database';
import {
  resolveVideoSiblingPosterUrl,
  ensureVideoPosterWebp
} from './imageThumbService';

export type HomeBlockType = 'text' | 'products_list' | 'category_display';

export type ProductsListSource = 'featured' | 'new_arrivals' | 'category';

/** `categories` shows every direct child of the selected category. */
export type ProductsListItemType = 'products' | 'categories';

/** `fullscreen` = split-screen panels (pair on desktop); `full` = always one viewport panel */
export type CategoryDisplayMode = 'shop_the_look' | 'video' | 'fullscreen' | 'full';

export type ProductsListLayout = 'default' | 'couture_rail';

export interface TextBlockConfig {
  html: string;
  style?: 'default' | 'la_maison';
}

export interface ProductsListBlockConfig {
  title: string;
  discoverLink: string;
  source: ProductsListSource;
  categoryId?: number | null;
  limit?: number;
  layout?: ProductsListLayout;
  /** Defaults to products. `categories` ignores product source and limit. */
  itemType?: ProductsListItemType;
}

export interface HomeRailCategory {
  id: number;
  name: string;
  slug: string;
  image_url: string | null;
  thumb_url: string | null;
}

export type CategoryFocalPoint = 'top' | 'upper' | 'center' | 'bottom';

export interface CategoryDisplayBlockConfig {
  categoryId: number | null;
  displayMode: CategoryDisplayMode;
  /** Optional homepage heading. When empty, the category name is shown. */
  title?: string;
  introHtml?: string;
  /** Optional homepage override; when empty, category (parent-fallback) video is used */
  videoUrl?: string;
  /** Optional homepage poster override; when empty, category poster is used */
  videoPosterUrl?: string;
  /** Vertical focal point for split/full-screen panels (default 'upper' for fashion portraits). */
  focalPoint?: CategoryFocalPoint;
}

export type HomeBlockConfig =
  | TextBlockConfig
  | ProductsListBlockConfig
  | CategoryDisplayBlockConfig;

export interface HomePageBlock {
  id: number;
  type: HomeBlockType;
  sortOrder: number;
  isEnabled: boolean;
  config: HomeBlockConfig;
}

export interface ResolvedTextBlock extends HomePageBlock {
  type: 'text';
  config: TextBlockConfig;
}

export interface ResolvedProductsListBlock extends HomePageBlock {
  type: 'products_list';
  config: ProductsListBlockConfig;
  products: any[];
  categories: HomeRailCategory[];
}

export interface ResolvedCategoryDisplayBlock extends HomePageBlock {
  type: 'category_display';
  config: CategoryDisplayBlockConfig;
  category: any | null;
  products: any[];
  videoUrl: string;
  videoPosterUrl: string;
  /** Category (or parent) image for fullscreen fallback when no video */
  imageUrl: string;
}

export type ResolvedHomeBlock =
  | ResolvedTextBlock
  | ResolvedProductsListBlock
  | ResolvedCategoryDisplayBlock;

interface HomePageBlockRow {
  id: number;
  type: string;
  sort_order: number;
  is_enabled: number | boolean;
  config: string | Record<string, unknown>;
}

function parseConfig(raw: string | Record<string, unknown>): HomeBlockConfig {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as HomeBlockConfig;
    } catch {
      return { html: '' } as TextBlockConfig;
    }
  }
  return raw as unknown as HomeBlockConfig;
}

function isListedCategory(category: { is_active?: boolean | number; slug?: string }): boolean {
  if (!category?.slug) return false;
  return category.is_active !== false && category.is_active !== 0;
}

function childCategoriesForRail(parent: { children?: any[] } | null | undefined): HomeRailCategory[] {
  const children = Array.isArray(parent?.children) ? parent.children : [];
  return children
    .filter((child) => isListedCategory(child))
    .slice()
    .sort((a, b) => {
      const order = (Number(a.order_index) || 0) - (Number(b.order_index) || 0);
      if (order !== 0) return order;
      return String(a.name || '').localeCompare(String(b.name || ''));
    })
    .map((child) => ({
      id: Number(child.id),
      name: String(child.name || ''),
      slug: String(child.slug),
      image_url: child.image_url ? String(child.image_url) : null,
      thumb_url: child.thumb_url ? String(child.thumb_url) : null
    }));
}

function mapRow(row: HomePageBlockRow): HomePageBlock {
  return {
    id: row.id,
    type: row.type as HomeBlockType,
    sortOrder: row.sort_order,
    isEnabled: Boolean(row.is_enabled),
    config: parseConfig(row.config)
  };
}

function blockLabel(block: HomePageBlock, categoryName?: string): string {
  switch (block.type) {
    case 'text': {
      const cfg = block.config as TextBlockConfig;
      if (cfg.style === 'la_maison') return 'Text — La Maison';
      return 'Text';
    }
    case 'products_list': {
      const cfg = block.config as ProductsListBlockConfig;
      const title = cfg.title || 'Untitled';
      if (cfg.itemType === 'categories') {
        return cfg.layout === 'couture_rail'
          ? `Couture rail — ${title} (child categories)`
          : `Child categories — ${title}`;
      }
      if (cfg.layout === 'couture_rail') {
        return `Couture rail — ${title}`;
      }
      return `Products — ${title}`;
    }
    case 'category_display': {
      const cfg = block.config as CategoryDisplayBlockConfig;
      const mode =
        cfg.displayMode === 'full'
          ? 'Full screen'
          : cfg.displayMode === 'fullscreen'
            ? 'Split screen'
            : cfg.displayMode === 'video'
              ? 'Video'
              : 'Shop The Look';
      const name = categoryName || (cfg.categoryId ? `Category #${cfg.categoryId}` : 'No category');
      const heading = cfg.title?.trim() || name;
      return `Category — ${heading} (${mode})`;
    }
    default:
      return block.type;
  }
}

export class HomePageBlockService {
  private static instance: HomePageBlockService;
  private resolvedCache: { data: ResolvedHomeBlock[] | null; expires: number } = {
    data: null,
    expires: 0
  };
  private readonly RESOLVED_CACHE_TTL_MS = 30_000;

  public static getInstance(): HomePageBlockService {
    if (!HomePageBlockService.instance) {
      HomePageBlockService.instance = new HomePageBlockService();
    }
    return HomePageBlockService.instance;
  }

  public invalidateCache(): void {
    this.resolvedCache = { data: null, expires: 0 };
  }

  public async getResolvedActiveBlocks(preloadedCategoryTree?: any[]): Promise<ResolvedHomeBlock[]> {
    if (this.resolvedCache.data && Date.now() < this.resolvedCache.expires) {
      return this.resolvedCache.data;
    }
    const blocks = await this.getBlocks(false);
    const resolved = await this.resolveBlocksForRender(blocks, preloadedCategoryTree);
    this.resolvedCache = {
      data: resolved,
      expires: Date.now() + this.RESOLVED_CACHE_TTL_MS
    };
    return resolved;
  }

  public async getBlocks(includeDisabled = false): Promise<HomePageBlock[]> {
    const where = includeDisabled ? '' : 'WHERE is_enabled = 1';
    const [rows] = await db.query(
      `SELECT * FROM home_page_blocks ${where} ORDER BY sort_order ASC, id ASC`
    );
    return (rows as HomePageBlockRow[]).map(mapRow);
  }

  public async getBlockById(id: number): Promise<HomePageBlock | null> {
    const [rows] = await db.query(
      `SELECT * FROM home_page_blocks WHERE id = ? LIMIT 1`,
      [id]
    );
    const list = rows as HomePageBlockRow[];
    return list?.length ? mapRow(list[0]) : null;
  }

  public async createBlock(
    type: HomeBlockType,
    config: HomeBlockConfig
  ): Promise<number | null> {
    const [maxRows] = await db.query(
      `SELECT MAX(sort_order) AS maxOrder FROM home_page_blocks`
    );
    const sortOrder = Number((maxRows as { maxOrder: number | null }[])?.[0]?.maxOrder ?? -1) + 1;
    const [result] = await db.execute(
      `INSERT INTO home_page_blocks (type, sort_order, is_enabled, config) VALUES (?, ?, 1, ?)`,
      [type, sortOrder, JSON.stringify(config)]
    );
    this.invalidateCache();
    return (result as { insertId?: number }).insertId ?? null;
  }

  public async updateBlock(
    id: number,
    config: HomeBlockConfig,
    isEnabled?: boolean
  ): Promise<boolean> {
    if (isEnabled === undefined) {
      const [result] = await db.execute(
        `UPDATE home_page_blocks SET config = ? WHERE id = ?`,
        [JSON.stringify(config), id]
      );
      this.invalidateCache();
      return (result as { affectedRows?: number }).affectedRows === 1;
    }
    const [result] = await db.execute(
      `UPDATE home_page_blocks SET config = ?, is_enabled = ? WHERE id = ?`,
      [JSON.stringify(config), isEnabled ? 1 : 0, id]
    );
    this.invalidateCache();
    return (result as { affectedRows?: number }).affectedRows === 1;
  }

  public async deleteBlock(id: number): Promise<boolean> {
    const [result] = await db.execute(`DELETE FROM home_page_blocks WHERE id = ?`, [
      id
    ]);
    this.invalidateCache();
    return (result as { affectedRows?: number }).affectedRows === 1;
  }

  public async toggleBlock(id: number, enabled: boolean): Promise<boolean> {
    const [result] = await db.execute(
      `UPDATE home_page_blocks SET is_enabled = ? WHERE id = ?`,
      [enabled ? 1 : 0, id]
    );
    this.invalidateCache();
    return (result as { affectedRows?: number }).affectedRows === 1;
  }

  public async reorderBlocks(orderedIds: number[]): Promise<boolean> {
    if (!orderedIds.length) return true;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (let i = 0; i < orderedIds.length; i++) {
        await conn.execute(
          `UPDATE home_page_blocks SET sort_order = ? WHERE id = ?`,
          [i, orderedIds[i]]
        );
      }
      await conn.commit();
      this.invalidateCache();
      return true;
    } catch (e) {
      await conn.rollback();
      console.error('[homePageBlockService] reorder failed:', e);
      return false;
    } finally {
      conn.release();
    }
  }

  public getBlockLabel(block: HomePageBlock, categoryName?: string): string {
    return blockLabel(block, categoryName);
  }

  public defaultConfigForType(type: HomeBlockType): HomeBlockConfig {
    switch (type) {
      case 'text':
        return { html: '', style: 'default' };
      case 'products_list':
        return {
          title: 'New Arrivals',
          discoverLink: '/shop?new_arrival=true',
          source: 'new_arrivals',
          limit: 4,
          layout: 'default'
        };
      case 'category_display':
        return {
          categoryId: null,
          displayMode: 'fullscreen',
          introHtml: ''
        };
      default:
        return { html: '' };
    }
  }

  public async resolveBlocksForRender(
    blocks: HomePageBlock[],
    preloadedCategoryTree?: any[]
  ): Promise<ResolvedHomeBlock[]> {
    if (!blocks.length) return [];

    const productService = (await import('./productService')).default;
    const categoryService = (await import('./categoryService')).default;

    // Only fetch products for shop_the_look category_display blocks (fullscreen/full/video never render products)
    const shopLookCategoryIds = new Set<number>();
    for (const block of blocks) {
      if (block.type === 'category_display') {
        const cfg = block.config as CategoryDisplayBlockConfig;
        if (cfg.categoryId && cfg.displayMode === 'shop_the_look') {
          shopLookCategoryIds.add(cfg.categoryId);
        }
      }
    }

    const allCategories =
      Array.isArray(preloadedCategoryTree) && preloadedCategoryTree.length > 0
        ? preloadedCategoryTree
        : await categoryService.getCategoryTree();
    const categoryById = new Map<number, any>();
    const flatten = (cats: any[]) => {
      for (const c of cats) {
        categoryById.set(c.id, c);
        if (c.children?.length) flatten(c.children);
      }
    };
    flatten(allCategories);

    const categoryProductsMap: Record<number, any[]> = {};
    await Promise.all(
      Array.from(shopLookCategoryIds).map(async (catId) => {
        const result = await productService.getProducts({
          is_active: true,
          status: 'published',
          category_id: catId,
          page: 1,
          limit: 6,
          sort_by: 'created_at',
          sort_order: 'DESC'
        });
        categoryProductsMap[catId] = result.products || [];
      })
    );

    const resolved = await Promise.all(
      blocks.map(async (block): Promise<ResolvedHomeBlock | null> => {
        if (block.type === 'text') {
          return {
            ...block,
            type: 'text',
            config: block.config as TextBlockConfig
          };
        }

        if (block.type === 'products_list') {
          const cfg = block.config as ProductsListBlockConfig;
          if (cfg.itemType === 'categories') {
            const parent = cfg.categoryId ? categoryById.get(cfg.categoryId) ?? null : null;
            return {
              ...block,
              type: 'products_list',
              config: cfg,
              products: [],
              categories: childCategoriesForRail(parent)
            };
          }
          const maxLimit = cfg.layout === 'couture_rail' ? 24 : 12;
          const defaultLimit = cfg.layout === 'couture_rail' ? 12 : 4;
          const limit = Math.min(Math.max(cfg.limit ?? defaultLimit, 1), maxLimit);
          const query: Record<string, unknown> = {
            is_active: true,
            status: 'published',
            page: 1,
            limit,
            sort_by: 'created_at',
            sort_order: 'DESC'
          };
          if (cfg.source === 'featured') {
            query.is_featured = true;
          } else if (cfg.source === 'new_arrivals') {
            query.is_new_arrival = true;
          } else if (cfg.source === 'category' && cfg.categoryId) {
            query.category_id = cfg.categoryId;
          }
          const result = await productService.getProducts(query as any);
          const products = result.products || [];
          return {
            ...block,
            type: 'products_list',
            config: cfg,
            products,
            categories: []
          };
        }

        if (block.type === 'category_display') {
          const cfg = block.config as CategoryDisplayBlockConfig;
          const category = cfg.categoryId
            ? categoryById.get(cfg.categoryId) ?? null
            : null;
          const products =
            cfg.categoryId && cfg.displayMode === 'shop_the_look'
              ? categoryProductsMap[cfg.categoryId] || []
              : [];

          let videoUrl = '';
          let videoPosterUrl = '';
          let imageUrl = '';
          const isBleedPanel =
            cfg.displayMode === 'fullscreen' || cfg.displayMode === 'full';
          if (cfg.displayMode === 'video' || isBleedPanel) {
            const explicitVideoUrl = cfg.videoUrl?.trim() || '';
            const explicitPosterUrl = cfg.videoPosterUrl?.trim() || '';
            videoUrl = explicitVideoUrl;
            videoPosterUrl = explicitPosterUrl;
            if (cfg.categoryId && (!videoUrl || (!videoPosterUrl && !explicitVideoUrl) || isBleedPanel)) {
              const media = await categoryService.resolveCategoryHeroMedia(cfg.categoryId);
              if (!videoUrl) videoUrl = media.video_url?.trim() || '';
              if (isBleedPanel) {
                imageUrl = media.poster_image_url?.trim() || category?.image_url?.trim() || '';
              }
            } else if (isBleedPanel && category?.image_url) {
              imageUrl = String(category.image_url).trim();
            }

            // For video panels without an explicit custom poster, always prefer an actual frame
            // extracted from the playing video (<video>.poster.webp) rather than an unrelated category photo.
            if (videoUrl && !videoPosterUrl) {
              const normalizedVideoUrl =
                videoUrl.startsWith('http') || videoUrl.startsWith('/')
                  ? videoUrl
                  : '/images/home-content/' + videoUrl;
              const siblingPoster = resolveVideoSiblingPosterUrl(normalizedVideoUrl);
              if (siblingPoster) {
                videoPosterUrl = siblingPoster;
              } else {
                ensureVideoPosterWebp(normalizedVideoUrl, () => this.invalidateCache());
              }
            }
          }

          return {
            ...block,
            type: 'category_display',
            config: cfg,
            category,
            products,
            videoUrl,
            videoPosterUrl,
            imageUrl
          };
        }

        return null;
      })
    );

    return resolved.filter((b): b is ResolvedHomeBlock => b !== null);
  }
}

export default HomePageBlockService;

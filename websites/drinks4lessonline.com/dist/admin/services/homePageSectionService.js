"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.HomePageSectionService = exports.salePageSchema = exports.blogConfigSchema = exports.testimonialsConfigSchema = exports.mosaicConfigSchema = exports.productsConfigSchema = exports.DEFAULT_QUOTES = exports.SECTION_TYPES = exports.MOSAIC_SLUGS = void 0;
exports.defaultConfig = defaultConfig;
exports.sectionLabel = sectionLabel;
const zod_1 = require("zod");
const database_1 = require("../../src/config/database");
exports.MOSAIC_SLUGS = ['cigarettes', 'cigars', 'shisha', 'spirits', 'wines', 'gifts'];
exports.SECTION_TYPES = ['slider', 'products', 'mosaic', 'testimonials', 'blog'];
exports.DEFAULT_QUOTES = [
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
const linkSchema = zod_1.z.string().trim().max(500).refine((value) => {
    if (!value)
        return true;
    if (value.startsWith('/') && !value.startsWith('//'))
        return true;
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}, 'Use a site path such as /our-categories, or a full http(s) URL.');
exports.productsConfigSchema = zod_1.z.object({
    eyebrow: zod_1.z.string().trim().max(80).default('FEATURED'),
    title: zod_1.z.string().trim().min(1).max(120),
    buttonLabel: zod_1.z.string().trim().max(80).default('SHOP NOW'),
    buttonLink: linkSchema.default('/our-categories'),
    source: zod_1.z.enum(['featured', 'newest', 'on_sale', 'category']),
    categoryId: zod_1.z.union([zod_1.z.null(), zod_1.z.coerce.number().int().positive()]).optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(24).default(15)
}).superRefine((value, ctx) => {
    if (value.source === 'category' && !value.categoryId) {
        ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Choose a category.' });
    }
});
exports.mosaicConfigSchema = zod_1.z.object({
    tiles: zod_1.z.array(zod_1.z.object({
        slug: zod_1.z.enum(exports.MOSAIC_SLUGS),
        label: zod_1.z.string().trim().min(1).max(40)
    })).length(6)
}).superRefine((value, ctx) => {
    const slugs = value.tiles.map((tile) => tile.slug);
    if (new Set(slugs).size !== exports.MOSAIC_SLUGS.length || exports.MOSAIC_SLUGS.some((slug) => !slugs.includes(slug))) {
        ctx.addIssue({ code: 'custom', path: ['tiles'], message: 'The mosaic keeps the six current categories.' });
    }
});
exports.testimonialsConfigSchema = zod_1.z.object({
    quotes: zod_1.z.array(zod_1.z.object({
        quote: zod_1.z.string().trim().min(1).max(1000),
        name: zod_1.z.string().trim().min(1).max(80)
    })).min(1).max(20)
});
exports.blogConfigSchema = zod_1.z.object({
    limit: zod_1.z.coerce.number().int().min(1).max(6).default(3),
    continueLabel: zod_1.z.string().trim().min(1).max(80).default('CONTINUE READING')
});
exports.salePageSchema = zod_1.z.object({
    saleTitle: zod_1.z.string().trim().max(255).default('Sale'),
    saleMetaTitle: zod_1.z.string().trim().max(255).default(''),
    saleMetaDescription: zod_1.z.string().trim().max(500).default('')
});
function defaultConfig(type) {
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
                tiles: exports.MOSAIC_SLUGS.map((slug) => ({ slug, label: slug.toUpperCase() }))
            };
        case 'testimonials':
            return { quotes: exports.DEFAULT_QUOTES.map((item) => ({ ...item })) };
        case 'blog':
            return { limit: 3, continueLabel: 'CONTINUE READING' };
        default:
            return {};
    }
}
function sectionLabel(section) {
    if (section.type === 'products') {
        const title = String(section.config.title || 'Products');
        const source = String(section.config.source || 'featured');
        const sourceLabel = source === 'on_sale' ? 'on sale' : source === 'newest' ? 'newest' : source === 'category' ? 'category' : 'featured';
        return `Products — ${title} (${sourceLabel})`;
    }
    if (section.type === 'slider')
        return 'Slider';
    if (section.type === 'mosaic')
        return 'Category mosaic';
    if (section.type === 'testimonials')
        return 'Testimonials';
    return 'Blog';
}
function parseConfig(raw) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw))
        return raw;
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
                return parsed;
        }
        catch {
            return {};
        }
    }
    return {};
}
function mapRow(row) {
    const type = exports.SECTION_TYPES.includes(row.type) ? row.type : 'products';
    return {
        id: Number(row.id),
        type,
        sortOrder: Number(row.sort_order),
        isEnabled: row.is_enabled === true || Number(row.is_enabled) === 1,
        config: { ...defaultConfig(type), ...parseConfig(row.config) }
    };
}
class HomePageSectionService {
    constructor() {
        this.storefrontCache = { data: null, expires: 0 };
        this.STOREFRONT_CACHE_TTL_MS = 60000;
    }
    static getInstance() {
        if (!HomePageSectionService.instance) {
            HomePageSectionService.instance = new HomePageSectionService();
        }
        return HomePageSectionService.instance;
    }
    invalidateStorefrontCache() {
        this.storefrontCache = { data: null, expires: 0 };
    }
    async ensureTable() {
        await database_1.db.query(`
      CREATE TABLE IF NOT EXISTS home_page_blocks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        type VARCHAR(32) NOT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        is_enabled TINYINT(1) NOT NULL DEFAULT 1,
        config JSON NOT NULL,
        INDEX idx_home_blocks_order (sort_order, id)
      )
    `);
        await database_1.db.query("SELECT GET_LOCK('d4l_home_page_blocks', 15)");
        try {
            const [rows] = await database_1.db.query('SELECT COUNT(*) AS cnt FROM home_page_blocks');
            if (Number(rows[0]?.cnt || 0) === 0) {
                const seed = ['slider', 'products', 'mosaic', 'testimonials', 'blog'];
                for (let i = 0; i < seed.length; i++) {
                    await database_1.db.query('INSERT INTO home_page_blocks (type, sort_order, is_enabled, config) VALUES (?, ?, 1, ?)', [seed[i], i, JSON.stringify(defaultConfig(seed[i]))]);
                }
            }
            await database_1.db.query(`
        DELETE b FROM home_page_blocks b
        INNER JOIN home_page_blocks keep
          ON keep.type = b.type AND keep.sort_order = b.sort_order AND keep.id < b.id
      `);
        }
        finally {
            await database_1.db.query("SELECT RELEASE_LOCK('d4l_home_page_blocks')");
        }
    }
    async list() {
        await this.ensureTable();
        const [rows] = await database_1.db.query('SELECT id, type, sort_order, is_enabled, config FROM home_page_blocks ORDER BY sort_order ASC, id ASC');
        return (rows || []).map(mapRow);
    }
    async getById(id) {
        await this.ensureTable();
        const [rows] = await database_1.db.query('SELECT id, type, sort_order, is_enabled, config FROM home_page_blocks WHERE id = ? LIMIT 1', [id]);
        return rows[0] ? mapRow(rows[0]) : null;
    }
    async add(type) {
        const sections = await this.list();
        if (type === 'slider' && sections.some((section) => section.type === 'slider')) {
            throw new Error('The homepage already has a slider section.');
        }
        const sortOrder = sections.reduce((max, section) => Math.max(max, section.sortOrder), -1) + 1;
        const [result] = await database_1.db.query('INSERT INTO home_page_blocks (type, sort_order, is_enabled, config) VALUES (?, ?, 1, ?)', [type, sortOrder, JSON.stringify(defaultConfig(type))]);
        this.invalidateStorefrontCache();
        return Number(result.insertId);
    }
    async save(id, config, isEnabled) {
        await database_1.db.query('UPDATE home_page_blocks SET config = ?, is_enabled = ? WHERE id = ?', [JSON.stringify(config), isEnabled ? 1 : 0, id]);
        this.invalidateStorefrontCache();
    }
    async setEnabled(id, isEnabled) {
        await database_1.db.query('UPDATE home_page_blocks SET is_enabled = ? WHERE id = ?', [isEnabled ? 1 : 0, id]);
        this.invalidateStorefrontCache();
    }
    async remove(id) {
        await database_1.db.query('DELETE FROM home_page_blocks WHERE id = ?', [id]);
        this.invalidateStorefrontCache();
    }
    async reorder(ids) {
        for (let i = 0; i < ids.length; i++) {
            await database_1.db.query('UPDATE home_page_blocks SET sort_order = ? WHERE id = ?', [i, ids[i]]);
        }
        this.invalidateStorefrontCache();
    }
    async resolveForStorefront() {
        if (this.storefrontCache.data && Date.now() < this.storefrontCache.expires) {
            return this.storefrontCache.data;
        }
        const sections = (await this.list()).filter((section) => section.isEnabled);
        const needsSlides = sections.some((section) => section.type === 'slider');
        const needsProducts = sections.some((section) => section.type === 'products');
        const needsMosaic = sections.some((section) => section.type === 'mosaic');
        const needsBlog = sections.some((section) => section.type === 'blog');
        const sliderService = (await Promise.resolve().then(() => __importStar(require('./sliderService')))).SliderService.getInstance();
        const productService = (await Promise.resolve().then(() => __importStar(require('../../src/services/productService')))).default;
        const categoryService = (await Promise.resolve().then(() => __importStar(require('../../src/services/categoryService')))).default;
        const pagesService = (await Promise.resolve().then(() => __importStar(require('./pagesService')))).PagesService.getInstance();
        let slides = [];
        if (needsSlides) {
            sliderService.reloadData();
            slides = await sliderService.getActiveSlides();
        }
        let categories = [];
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
                    const config = exports.productsConfigSchema.parse(section.config);
                    const products = await this.loadProducts(productService, config);
                    rendered.push({ ...section, config, products });
                    continue;
                }
                if (section.type === 'mosaic') {
                    const config = exports.mosaicConfigSchema.parse(section.config);
                    const bySlug = {};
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
                    const config = exports.testimonialsConfigSchema.parse(section.config);
                    rendered.push({ ...section, config, quotes: config.quotes });
                    continue;
                }
                if (section.type === 'blog') {
                    const config = exports.blogConfigSchema.parse(section.config);
                    let posts = [];
                    try {
                        const blogRes = await pagesService.getPagesWithPagination({
                            page: 1,
                            itemsPerPage: config.limit,
                            status: 'published',
                            tag: 'blog'
                        });
                        posts = blogRes.pages || [];
                    }
                    catch {
                        posts = [];
                    }
                    rendered.push({ ...section, config, posts });
                }
            }
            catch (error) {
                console.error('Skipping homepage section', section.id, error);
            }
        }
        this.storefrontCache = {
            data: rendered,
            expires: Date.now() + this.STOREFRONT_CACHE_TTL_MS
        };
        return rendered;
    }
    async loadProducts(productService, config) {
        const filters = {
            is_active: true,
            status: 'published',
            page: 1,
            limit: config.source === 'featured' ? Math.max(config.limit, 20) : config.limit,
            sort_by: 'created_at',
            sort_order: 'DESC'
        };
        if (config.source === 'featured')
            filters.is_featured = true;
        if (config.source === 'on_sale')
            filters.on_sale = true;
        if (config.source === 'category' && config.categoryId)
            filters.category_id = config.categoryId;
        const result = await productService.getProducts(filters);
        let products = result.products || [];
        if (config.source === 'featured') {
            products = products
                .sort((a, b) => {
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
exports.HomePageSectionService = HomePageSectionService;
//# sourceMappingURL=homePageSectionService.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductService = void 0;
exports.attachMultiPriceListingFieldsForProduct = attachMultiPriceListingFieldsForProduct;
const database_1 = require("../config/database");
const productAttributeService_1 = require("../../admin/services/productAttributeService");
const variantDisplayService_1 = require("./variantDisplayService");
const imageThumbService_1 = require("./imageThumbService");
const productImageUrlService_1 = require("./productImageUrlService");
function attachMultiPriceListingFieldsForProduct(product, variants) {
    if (!variants || variants.length === 0) {
        product.has_multi_prices = false;
        return;
    }
    const prices = [];
    for (const v of variants) {
        if (v && v.price != null && String(v.price) !== '') {
            const n = Number(v.price);
            if (Number.isFinite(n)) {
                prices.push(n);
            }
        }
    }
    if (prices.length === 0) {
        product.has_multi_prices = false;
        return;
    }
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    product.variant_price_min = min;
    product.variant_price_max = max;
    const round2 = (x) => Math.round(x * 100) / 100;
    const uniques = new Set(prices.map(round2));
    product.has_multi_prices = uniques.size > 1;
}
class ProductService {
    constructor() { }
    static getInstance() {
        if (!ProductService.instance) {
            ProductService.instance = new ProductService();
        }
        return ProductService.instance;
    }
    async getProductById(id) {
        try {
            const [rows] = await database_1.db.query('SELECT * FROM products WHERE id = ?', [id]);
            return rows.length > 0 ? rows[0] : null;
        }
        catch (error) {
            console.error('Error getting product by ID:', error);
            throw error;
        }
    }
    async getProductBySlug(slug) {
        try {
            const [rows] = await database_1.db.query('SELECT * FROM products WHERE slug = ?', [slug]);
            return rows.length > 0 ? rows[0] : null;
        }
        catch (error) {
            console.error('Error getting product by slug:', error);
            throw error;
        }
    }
    async getProductWithDetails(id) {
        try {
            const product = await this.getProductById(id);
            if (!product)
                return null;
            let category = null;
            if (product.category_id) {
                const [categoryRows] = await database_1.db.query('SELECT id, name, slug FROM product_categories WHERE id = ?', [product.category_id]);
                if (categoryRows.length > 0) {
                    category = categoryRows[0];
                }
            }
            const [allCategoryRows] = await database_1.db.query(`SELECT pc.id, pc.name, pc.slug 
         FROM product_categories pc
         JOIN product_category_relations pcr ON pc.id = pcr.category_id
         WHERE pcr.product_id = ?`, [id]);
            const [imageRows] = await database_1.db.query('SELECT id, image_url, thumb_url, alt_text, is_primary, order_index, attribute_value_id FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, order_index ASC, id ASC', [id]);
            const [variantRows] = await database_1.db.query('SELECT id, sku, name, attributes, price, compare_at_price, stock_quantity, is_default, track_inventory FROM product_variants WHERE product_id = ? AND is_active = TRUE ORDER BY is_default DESC, id ASC', [id]);
            const variants = variantRows.map(v => ({
                ...v,
                attributes: typeof v.attributes === 'string' ? JSON.parse(v.attributes) : v.attributes
            }));
            let brand = null;
            const brandId = product.brand_id;
            if (brandId) {
                const [brandRows] = await database_1.db.query('SELECT id, name, slug, logo_url FROM brands WHERE id = ? AND is_active = TRUE', [brandId]);
                if (brandRows.length > 0)
                    brand = brandRows[0];
            }
            return {
                ...product,
                category,
                brand,
                categories: allCategoryRows,
                images: (0, productImageUrlService_1.normalizeProductImages)(id, imageRows),
                variants
            };
        }
        catch (error) {
            console.error('Error getting product with details:', error);
            throw error;
        }
    }
    async buildAttributeWhere(attributeFilters) {
        const conditions = [];
        const params = [];
        if (!attributeFilters || Object.keys(attributeFilters).length === 0) {
            return { conditions, params };
        }
        for (const [attrSlug, valueArray] of Object.entries(attributeFilters)) {
            if (!Array.isArray(valueArray) || valueArray.length === 0)
                continue;
            const [variantTypeRows] = await database_1.db.query('SELECT id FROM variant_types WHERE slug = ? AND is_active = TRUE', [attrSlug]);
            if (variantTypeRows.length === 0)
                continue;
            const variantTypeId = variantTypeRows[0].id;
            const placeholders = valueArray.map(() => '?').join(',');
            const [valueRows] = await database_1.db.query(`SELECT id FROM variant_type_values WHERE variant_type_id = ? AND value IN (${placeholders}) AND is_active = TRUE`, [variantTypeId, ...valueArray]);
            if (valueRows.length === 0)
                continue;
            const valueIds = valueRows.map((row) => row.id);
            const valueChecks = valueIds.map(() => 'JSON_CONTAINS(selected_values, ?)').join(' OR ');
            conditions.push(`p.id IN (
          SELECT product_id FROM product_attributes
          WHERE variant_type_id = ?
          AND (${valueChecks})
        )`);
            params.push(variantTypeId, ...valueIds.map((id) => JSON.stringify([id])));
        }
        return { conditions, params };
    }
    async buildStorefrontBaseWhere(filters) {
        const conditions = ['p.is_active = 1', `p.status = 'published'`];
        const params = [];
        if (filters.category_id) {
            conditions.push('p.id IN (SELECT product_id FROM product_category_relations WHERE category_id = ?)');
            params.push(filters.category_id);
        }
        if (filters.brand_id) {
            conditions.push('p.brand_id = ?');
            params.push(filters.brand_id);
        }
        if (filters.search) {
            conditions.push('(MATCH(p.name, p.short_description, p.description) AGAINST(? IN BOOLEAN MODE) OR p.name LIKE ? OR p.sku LIKE ?)');
            const searchTerm = `*${filters.search}*`;
            params.push(searchTerm, `%${filters.search}%`, `%${filters.search}%`);
        }
        if (filters.is_featured) {
            conditions.push('p.is_featured = 1');
        }
        if (filters.on_sale) {
            conditions.push('p.is_on_sale = 1');
        }
        const attr = await this.buildAttributeWhere(filters.attributes);
        conditions.push(...attr.conditions);
        params.push(...attr.params);
        return { conditions, params };
    }
    applyStorefrontResultFilters(filters, base) {
        const conditions = [...base.conditions];
        const params = [...base.params];
        if (filters.min_price !== undefined && Number.isFinite(filters.min_price)) {
            conditions.push('p.price >= ?');
            params.push(filters.min_price);
        }
        if (filters.max_price !== undefined && Number.isFinite(filters.max_price)) {
            conditions.push('p.price <= ?');
            params.push(filters.max_price);
        }
        if (filters.in_stock !== false) {
            conditions.push('(p.track_inventory = 0 OR p.stock_quantity > 0)');
        }
        if (filters.country) {
            conditions.push('p.country_of_origin = ?');
            params.push(filters.country);
        }
        if (filters.fabrication) {
            conditions.push('p.fabrication_type = ?');
            params.push(filters.fabrication);
        }
        if (filters.brand_slug) {
            conditions.push('p.brand_id IN (SELECT id FROM brands WHERE slug = ? AND is_active = 1)');
            params.push(filters.brand_slug);
        }
        return { conditions, params };
    }
    mapListingImage(productId, img) {
        const normalized = (0, productImageUrlService_1.normalizeProductImageRow)(productId, img);
        let imageUrl = normalized.image_url || '';
        if (imageUrl) {
            imageUrl = imageUrl.trim().replace(/\\/g, '/').replace(/^\/+/, '/');
            if (!imageUrl.startsWith('/'))
                imageUrl = '/' + imageUrl;
            imageUrl = imageUrl.replace(/\/+/g, '/');
        }
        const rawThumb = normalized.thumb_url ?? null;
        return {
            ...normalized,
            image_url: imageUrl,
            thumb_url: (0, imageThumbService_1.resolveListingThumbUrl)(imageUrl, rawThumb),
            thumb_url_db: rawThumb
        };
    }
    async getStorefrontListing(filters = {}) {
        const page = Math.max(1, filters.page || 1);
        const limit = Math.min(100, Math.max(1, filters.limit || 100));
        const base = await this.buildStorefrontBaseWhere(filters);
        const baseWhere = `WHERE ${base.conditions.join(' AND ')}`;
        const filtered = this.applyStorefrontResultFilters(filters, base);
        const filteredWhere = `WHERE ${filtered.conditions.join(' AND ')}`;
        const [priceRows] = await database_1.db.query(`SELECT MIN(p.price) AS min_price, MAX(p.price) AS max_price FROM products p ${baseWhere}`, base.params);
        const minRaw = Number(priceRows[0]?.min_price);
        const maxRaw = Number(priceRows[0]?.max_price);
        const priceRange = {
            min: Number.isFinite(minRaw) ? Math.floor(minRaw) : 0,
            max: Number.isFinite(maxRaw) ? Math.ceil(maxRaw) : 0
        };
        const [countryRows] = await database_1.db.query(`SELECT DISTINCT TRIM(p.country_of_origin) AS v FROM products p ${baseWhere}
       AND p.country_of_origin IS NOT NULL AND TRIM(p.country_of_origin) <> ''
       ORDER BY v ASC`, base.params);
        const countryOptions = (countryRows || []).map((r) => String(r.v)).filter(Boolean);
        const [fabRows] = await database_1.db.query(`SELECT DISTINCT TRIM(p.fabrication_type) AS v FROM products p ${baseWhere}
       AND p.fabrication_type IS NOT NULL AND TRIM(p.fabrication_type) <> ''
       ORDER BY v ASC`, base.params);
        const fabricationOptions = (fabRows || []).map((r) => String(r.v)).filter(Boolean);
        const [brandRows] = await database_1.db.query(`SELECT b.id, b.name, b.slug, COUNT(*) AS count
       FROM products p
       JOIN brands b ON b.id = p.brand_id AND b.is_active = 1
       ${baseWhere}
       GROUP BY b.id, b.name, b.slug
       ORDER BY b.name ASC`, base.params);
        const brandOptions = (brandRows || []).map((b) => ({
            id: Number(b.id),
            name: String(b.name),
            slug: String(b.slug),
            count: Number(b.count) || 0
        }));
        const [featuredRows] = await database_1.db.query(`SELECT 1 AS hit FROM products p ${baseWhere} AND p.is_featured = 1 LIMIT 1`, base.params);
        const hasFeaturedInSet = Array.isArray(featuredRows) && featuredRows.length > 0;
        const [countRows] = await database_1.db.query(`SELECT COUNT(*) AS count FROM products p ${filteredWhere}`, filtered.params);
        const total = Number(countRows[0]?.count) || 0;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const offset = (page - 1) * limit;
        const validSortFields = ['name', 'price', 'created_at', 'rating_average', 'view_count'];
        const sortField = validSortFields.includes(String(filters.sort_by || ''))
            ? String(filters.sort_by)
            : 'created_at';
        const sortDirection = filters.sort_order === 'ASC' ? 'ASC' : 'DESC';
        const [rows] = await database_1.db.query(`SELECT
         p.id, p.name, p.slug, p.sku, p.price, p.compare_at_price,
         p.stock_quantity, p.track_inventory, p.is_featured, p.is_on_sale,
         p.brand_id, p.country_of_origin, p.fabrication_type, p.volume_tiers,
         p.created_at,
         (SELECT COUNT(*) > 0 FROM product_variants pv WHERE pv.product_id = p.id AND pv.is_active = TRUE) AS has_variants,
         pi.id AS image_id, pi.image_url, pi.thumb_url, pi.alt_text, pi.is_primary, pi.order_index, pi.attribute_value_id
       FROM products p
       LEFT JOIN product_images pi ON pi.id = (
         SELECT id FROM product_images
         WHERE product_id = p.id
         ORDER BY is_primary DESC, order_index ASC, id ASC
         LIMIT 1
       )
       ${filteredWhere}
       ORDER BY p.${sortField} ${sortDirection}
       LIMIT ? OFFSET ?`, [...filtered.params, limit, offset]);
        const products = (rows || []).map((row) => {
            const product = {
                id: row.id,
                name: row.name,
                slug: row.slug,
                sku: row.sku,
                price: row.price,
                compare_at_price: row.compare_at_price,
                stock_quantity: row.stock_quantity,
                track_inventory: row.track_inventory === 1 || row.track_inventory === true,
                is_featured: row.is_featured === 1 || row.is_featured === true,
                is_on_sale: row.is_on_sale === 1 || row.is_on_sale === true,
                brand_id: row.brand_id,
                country_of_origin: row.country_of_origin,
                fabrication_type: row.fabrication_type,
                volume_tiers: row.volume_tiers,
                created_at: row.created_at,
                has_variants: row.has_variants === 1 || row.has_variants === true,
                images: []
            };
            if (row.image_id) {
                product.images = [this.mapListingImage(row.id, {
                        id: row.image_id,
                        image_url: row.image_url,
                        thumb_url: row.thumb_url,
                        alt_text: row.alt_text,
                        is_primary: row.is_primary,
                        order_index: row.order_index,
                        attribute_value_id: row.attribute_value_id
                    })];
            }
            return product;
        });
        const facets = await this.getStorefrontFacets(filteredWhere, filtered.params);
        return {
            products,
            total,
            page,
            limit,
            totalPages,
            priceRange,
            brandOptions,
            countryOptions,
            fabricationOptions,
            hasFeaturedInSet,
            categories: facets.categories,
            attributes: facets.attributes
        };
    }
    async getStorefrontFacets(filteredWhere, filteredParams) {
        const [categoryRows] = await database_1.db.query(`SELECT DISTINCT pc.id, pc.name, pc.slug, pc.parent_id
       FROM product_categories pc
       JOIN product_category_relations pcr ON pc.id = pcr.category_id
       JOIN products p ON p.id = pcr.product_id
       ${filteredWhere}
       ORDER BY pc.name`, filteredParams);
        const categoryMap = new Map();
        (categoryRows || []).forEach((cat) => {
            categoryMap.set(cat.id, { ...cat, children: [] });
        });
        const rootCategories = [];
        (categoryRows || []).forEach((cat) => {
            const category = categoryMap.get(cat.id);
            if (cat.parent_id && categoryMap.has(cat.parent_id)) {
                categoryMap.get(cat.parent_id).children.push(category);
            }
            else {
                rootCategories.push(category);
            }
        });
        const [productAttrRows] = await database_1.db.query(`SELECT pa.product_id, pa.variant_type_id, pa.selected_values
       FROM product_attributes pa
       JOIN products p ON p.id = pa.product_id
       ${filteredWhere}`, filteredParams);
        const availableValueIds = new Set();
        const typeIdsWithAttr = new Set();
        (productAttrRows || []).forEach((par) => {
            typeIdsWithAttr.add(Number(par.variant_type_id));
            try {
                const selectedValues = typeof par.selected_values === 'string'
                    ? JSON.parse(par.selected_values)
                    : par.selected_values;
                if (Array.isArray(selectedValues)) {
                    selectedValues.forEach((valId) => {
                        if (valId != null)
                            availableValueIds.add(Number(valId));
                    });
                }
            }
            catch {
            }
        });
        if (availableValueIds.size === 0) {
            return { categories: rootCategories, attributes: [] };
        }
        const [allVariantTypes] = await database_1.db.query(`SELECT vt.id, vt.name, vt.slug, vt.display_order
       FROM variant_types vt
       WHERE vt.is_active = TRUE
       ORDER BY vt.display_order, vt.name`);
        const [allVariantValues] = await database_1.db.query(`SELECT vtv.id, vtv.variant_type_id, vtv.value, vtv.color_code, vtv.image_url, vtv.display_order
       FROM variant_type_values vtv
       WHERE vtv.is_active = TRUE
       ORDER BY vtv.display_order, vtv.value`);
        const attributes = (allVariantTypes || [])
            .filter((vt) => typeIdsWithAttr.has(Number(vt.id)))
            .map((vt) => {
            const attrValues = (allVariantValues || [])
                .filter((vtv) => vtv.variant_type_id === vt.id && availableValueIds.has(Number(vtv.id)))
                .map((vtv) => ({
                id: vtv.id,
                value: vtv.value,
                color_code: vtv.color_code,
                image_url: vtv.image_url,
                display_order: vtv.display_order
            }))
                .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
            if (attrValues.length === 0)
                return null;
            return {
                id: vt.id,
                name: vt.name,
                slug: vt.slug,
                display_order: vt.display_order,
                values: attrValues
            };
        })
            .filter(Boolean)
            .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
        return { categories: rootCategories, attributes };
    }
    async getProducts(filters = {}) {
        try {
            const { category_id, category_slug, search, min_price, max_price, is_featured, is_active = true, status = 'published', in_stock, sort_by = 'created_at', sort_order = 'DESC', page = 1, limit = 20 } = filters;
            let whereConditions = [];
            let queryParams = [];
            if (category_id) {
                whereConditions.push('p.id IN (SELECT product_id FROM product_category_relations WHERE category_id = ?)');
                queryParams.push(category_id);
            }
            if (category_slug) {
                whereConditions.push('p.id IN (SELECT pcr.product_id FROM product_category_relations pcr JOIN product_categories pc ON pcr.category_id = pc.id WHERE pc.slug = ?)');
                queryParams.push(category_slug);
            }
            if (filters.brand_id) {
                whereConditions.push('p.brand_id = ?');
                queryParams.push(filters.brand_id);
            }
            if (filters.brand_slug) {
                whereConditions.push('p.brand_id IN (SELECT id FROM brands WHERE slug = ?)');
                queryParams.push(filters.brand_slug);
            }
            if (search) {
                whereConditions.push('(MATCH(p.name, p.short_description, p.description) AGAINST(? IN BOOLEAN MODE) OR p.name LIKE ? OR p.sku LIKE ?)');
                const searchTerm = `*${search}*`;
                queryParams.push(searchTerm, `%${search}%`, `%${search}%`);
            }
            if (min_price !== undefined) {
                whereConditions.push('p.price >= ?');
                queryParams.push(min_price);
            }
            if (max_price !== undefined) {
                whereConditions.push('p.price <= ?');
                queryParams.push(max_price);
            }
            if (is_featured !== undefined) {
                whereConditions.push('p.is_featured = ?');
                queryParams.push(is_featured);
            }
            if (is_active !== undefined) {
                whereConditions.push('p.is_active = ?');
                queryParams.push(is_active);
            }
            if (status) {
                whereConditions.push('p.status = ?');
                queryParams.push(status);
            }
            if (in_stock) {
                whereConditions.push('(p.track_inventory = FALSE OR p.stock_quantity > 0)');
            }
            if (filters.on_sale) {
                whereConditions.push('p.is_on_sale = 1');
            }
            const attr = await this.buildAttributeWhere(filters.attributes);
            if (attr.conditions.length > 0) {
                whereConditions.push(`(${attr.conditions.join(' AND ')})`);
                queryParams.push(...attr.params);
            }
            const whereClause = whereConditions.length > 0
                ? `WHERE ${whereConditions.join(' AND ')}`
                : '';
            const [countRows] = await database_1.db.query(`SELECT COUNT(*) as count FROM products p ${whereClause}`, queryParams);
            const total = countRows[0]?.count || 0;
            const validSortFields = ['name', 'price', 'created_at', 'rating_average', 'view_count'];
            const sortField = validSortFields.includes(sort_by) ? sort_by : 'created_at';
            const sortDirection = sort_order === 'ASC' ? 'ASC' : 'DESC';
            const offset = (page - 1) * limit;
            const totalPages = Math.ceil(total / limit);
            const [rows] = await database_1.db.query(`SELECT p.*, (SELECT COUNT(*) > 0 FROM product_variants WHERE product_id = p.id AND is_active = TRUE) as has_variants FROM products p ${whereClause} ORDER BY p.${sortField} ${sortDirection} LIMIT ? OFFSET ?`, [...queryParams, limit, offset]);
            if (rows.length > 0) {
                const productIds = rows.map(p => p.id);
                const [imageRows] = await database_1.db.query(`SELECT * FROM product_images WHERE product_id IN (?) ORDER BY product_id, is_primary DESC, order_index ASC`, [productIds]);
                rows.forEach((product) => {
                    product.has_variants = product.has_variants === 1 || product.has_variants === true;
                    product.images = imageRows.filter((img) => img.product_id === product.id).map((img) => {
                        return this.mapListingImage(product.id, img);
                    });
                });
            }
            return {
                products: rows,
                total,
                page,
                limit,
                totalPages
            };
        }
        catch (error) {
            console.error('Error getting products:', error);
            throw error;
        }
    }
    async attachColorOptionsForListing(products) {
        if (!products || products.length === 0)
            return;
        const productIds = products.map((p) => p.id);
        const [variantRows] = await database_1.db.query(`SELECT id, product_id, sku, name, attributes, price, stock_quantity, is_default, track_inventory
       FROM product_variants WHERE product_id IN (?) AND is_active = TRUE ORDER BY product_id, is_default DESC, id ASC`, [productIds]);
        const byProduct = new Map();
        for (const row of variantRows) {
            const pid = row.product_id;
            if (!byProduct.has(pid))
                byProduct.set(pid, []);
            byProduct.get(pid).push({
                ...row,
                attributes: typeof row.attributes === 'string' ? JSON.parse(row.attributes) : row.attributes
            });
        }
        const attrsByProduct = await productAttributeService_1.ProductAttributeService.getInstance().getProductAttributesForProducts(productIds);
        for (const product of products) {
            const variants = byProduct.get(product.id) || [];
            product.has_variants = variants.length > 0;
            attachMultiPriceListingFieldsForProduct(product, variants);
            const pas = attrsByProduct.get(product.id) || [];
            product.color_options = (0, variantDisplayService_1.buildColorOptionsForListing)(product, variants, pas);
        }
    }
    async getProductPriceRange(filters = {}) {
        try {
            const { category_id, category_slug, search, is_featured, is_active = true, status = 'published', in_stock } = filters;
            let whereConditions = [];
            let queryParams = [];
            if (category_id) {
                whereConditions.push('p.id IN (SELECT product_id FROM product_category_relations WHERE category_id = ?)');
                queryParams.push(category_id);
            }
            if (category_slug) {
                whereConditions.push('p.id IN (SELECT pcr.product_id FROM product_category_relations pcr JOIN product_categories pc ON pcr.category_id = pc.id WHERE pc.slug = ?)');
                queryParams.push(category_slug);
            }
            if (filters.brand_id) {
                whereConditions.push('p.brand_id = ?');
                queryParams.push(filters.brand_id);
            }
            if (filters.brand_slug) {
                whereConditions.push('p.brand_id IN (SELECT id FROM brands WHERE slug = ?)');
                queryParams.push(filters.brand_slug);
            }
            if (search) {
                whereConditions.push('(MATCH(p.name, p.short_description, p.description) AGAINST(? IN BOOLEAN MODE) OR p.name LIKE ? OR p.sku LIKE ?)');
                const searchTerm = `*${search}*`;
                queryParams.push(searchTerm, `%${search}%`, `%${search}%`);
            }
            if (is_featured !== undefined) {
                whereConditions.push('p.is_featured = ?');
                queryParams.push(is_featured);
            }
            if (is_active !== undefined) {
                whereConditions.push('p.is_active = ?');
                queryParams.push(is_active);
            }
            if (status) {
                whereConditions.push('p.status = ?');
                queryParams.push(status);
            }
            if (in_stock) {
                whereConditions.push('(p.track_inventory = FALSE OR p.stock_quantity > 0)');
            }
            if (filters.on_sale) {
                whereConditions.push('p.is_on_sale = 1');
            }
            if (filters.attributes && Object.keys(filters.attributes).length > 0) {
                const attributeFilters = filters.attributes;
                const attributeConditions = [];
                const attributeParams = [];
                for (const [attrSlug, valueArray] of Object.entries(attributeFilters)) {
                    if (Array.isArray(valueArray) && valueArray.length > 0) {
                        const [variantTypeRows] = await database_1.db.query('SELECT id FROM variant_types WHERE slug = ? AND is_active = TRUE', [attrSlug]);
                        if (variantTypeRows.length > 0) {
                            const variantTypeId = variantTypeRows[0].id;
                            const placeholders = valueArray.map(() => '?').join(',');
                            const [valueRows] = await database_1.db.query(`SELECT id FROM variant_type_values WHERE variant_type_id = ? AND value IN (${placeholders}) AND is_active = TRUE`, [variantTypeId, ...valueArray]);
                            if (valueRows.length > 0) {
                                const valueIds = valueRows.map((row) => row.id);
                                const valueChecks = valueIds.map((id) => {
                                    return `JSON_CONTAINS(selected_values, ?)`;
                                }).join(' OR ');
                                attributeConditions.push(`p.id IN (
                      SELECT product_id FROM product_attributes 
                      WHERE variant_type_id = ? 
                      AND (${valueChecks})
                    )`);
                                attributeParams.push(variantTypeId, ...valueIds.map((id) => JSON.stringify([id])));
                            }
                        }
                    }
                }
                if (attributeConditions.length > 0) {
                    whereConditions.push(`(${attributeConditions.join(' AND ')})`);
                    queryParams.push(...attributeParams);
                }
            }
            const whereClause = whereConditions.length > 0
                ? `WHERE ${whereConditions.join(' AND ')}`
                : '';
            const [rows] = await database_1.db.query(`SELECT MIN(price) as min_price, MAX(price) as max_price FROM products p ${whereClause}`, queryParams);
            return {
                min: rows[0]?.min_price || 0,
                max: rows[0]?.max_price || 0
            };
        }
        catch (error) {
            console.error('Error getting product price range:', error);
            return { min: 0, max: 0 };
        }
    }
    async getFeaturedProducts(limit = 10) {
        try {
            const [rows] = await database_1.db.query(`SELECT * FROM products WHERE is_featured = TRUE AND is_active = TRUE AND status = 'published' ORDER BY created_at DESC LIMIT ?`, [limit]);
            if (rows.length > 0) {
                const productIds = rows.map(p => p.id);
                const [imageRows] = await database_1.db.query(`SELECT * FROM product_images WHERE product_id IN (?) ORDER BY product_id, is_primary DESC, order_index ASC`, [productIds]);
                rows.forEach((product) => {
                    product.images = imageRows.filter((img) => img.product_id === product.id).map((img) => {
                        const normalized = (0, productImageUrlService_1.normalizeProductImageRow)(product.id, img);
                        let imageUrl = normalized.image_url || '';
                        if (imageUrl) {
                            imageUrl = imageUrl.trim().replace(/\\/g, '/').replace(/^\/+/, '/');
                            if (!imageUrl.startsWith('/')) {
                                imageUrl = '/' + imageUrl;
                            }
                            imageUrl = imageUrl.replace(/\/+/g, '/');
                        }
                        const rawThumb = normalized.thumb_url ?? null;
                        return {
                            ...normalized,
                            image_url: imageUrl,
                            thumb_url: (0, imageThumbService_1.resolveListingThumbUrl)(imageUrl, rawThumb),
                            thumb_url_db: rawThumb
                        };
                    });
                });
            }
            return rows;
        }
        catch (error) {
            console.error('Error getting featured products:', error);
            throw error;
        }
    }
    async getRelatedProducts(productId, categoryId, limit = 10) {
        try {
            const safeLimit = Math.min(20, Math.max(1, Number(limit) || 10));
            let rows = [];
            const seenIds = new Set([productId]);
            try {
                const [selfRows] = await database_1.db.query('SELECT tags FROM products WHERE id = ?', [productId]);
                let selfTags = [];
                if (selfRows.length > 0 && selfRows[0].tags) {
                    const parsed = typeof selfRows[0].tags === 'string' ? JSON.parse(selfRows[0].tags) : selfRows[0].tags;
                    if (Array.isArray(parsed))
                        selfTags = parsed.map((t) => String(t).trim()).filter(Boolean);
                }
                if (selfTags.length > 0) {
                    const conditions = selfTags.map(() => 'JSON_CONTAINS(p.tags, ?)').join(' OR ');
                    const params = [productId, ...selfTags.map((t) => JSON.stringify(t))];
                    const [relatedByTag] = await database_1.db.query(`SELECT p.* FROM products p
             WHERE p.id != ? AND p.is_active = TRUE AND p.status = 'published'
               AND p.tags IS NOT NULL AND (${conditions})
             ORDER BY RAND()
             LIMIT ${safeLimit}`, params);
                    for (const item of Array.isArray(relatedByTag) ? relatedByTag : []) {
                        if (!seenIds.has(item.id)) {
                            seenIds.add(item.id);
                            rows.push(item);
                        }
                    }
                }
            }
            catch {
            }
            if (rows.length < safeLimit) {
                const remaining = safeLimit - rows.length;
                const [categoryIdRows] = await database_1.db.query('SELECT category_id FROM product_category_relations WHERE product_id = ?', [productId]);
                const categoryIds = categoryIdRows.map(r => r.category_id);
                if (categoryId != null)
                    categoryIds.push(categoryId);
                const uniqueCategoryIds = [...new Set(categoryIds)].filter((id) => id != null && id > 0);
                if (uniqueCategoryIds.length > 0) {
                    const excludeIds = Array.from(seenIds);
                    const [relatedByCategory] = await database_1.db.query(`SELECT DISTINCT p.* FROM products p
             LEFT JOIN product_category_relations pcr ON pcr.product_id = p.id AND pcr.category_id IN (?)
             WHERE p.id NOT IN (?) AND p.is_active = TRUE AND p.status = 'published'
             AND (p.category_id IN (?) OR pcr.category_id IS NOT NULL)
             ORDER BY RAND()
             LIMIT ${remaining}`, [uniqueCategoryIds, excludeIds, uniqueCategoryIds]);
                    for (const item of Array.isArray(relatedByCategory) ? relatedByCategory : []) {
                        if (!seenIds.has(item.id)) {
                            seenIds.add(item.id);
                            rows.push(item);
                        }
                    }
                }
            }
            if (rows.length < safeLimit) {
                const remaining = safeLimit - rows.length;
                const excludeIds = Array.from(seenIds);
                const [anyProducts] = await database_1.db.query(`SELECT * FROM products WHERE id NOT IN (?) AND is_active = 1 AND status = 'published' ORDER BY RAND() LIMIT ${remaining}`, [excludeIds]);
                for (const item of Array.isArray(anyProducts) ? anyProducts : []) {
                    if (!seenIds.has(item.id)) {
                        seenIds.add(item.id);
                        rows.push(item);
                    }
                }
            }
            if (rows.length > 0) {
                const productIds = rows.map(p => p.id);
                const [imageRows] = await database_1.db.query(`SELECT * FROM product_images WHERE product_id IN (?) ORDER BY product_id, is_primary DESC, order_index ASC`, [productIds]);
                const [catRows] = await database_1.db.query(`SELECT pcr.product_id, pc.id, pc.name, pc.slug
           FROM product_category_relations pcr
           JOIN product_categories pc ON pc.id = pcr.category_id
           WHERE pcr.product_id IN (?)`, [productIds]);
                rows.forEach((product) => {
                    product.categories = catRows.filter((c) => c.product_id === product.id);
                    product.images = imageRows.filter((img) => img.product_id === product.id).map((img) => {
                        const normalized = (0, productImageUrlService_1.normalizeProductImageRow)(product.id, img);
                        let imageUrl = normalized.image_url || '';
                        if (imageUrl) {
                            imageUrl = imageUrl.trim().replace(/\\/g, '/').replace(/^\/+/, '/');
                            if (!imageUrl.startsWith('/')) {
                                imageUrl = '/' + imageUrl;
                            }
                            imageUrl = imageUrl.replace(/\/+/g, '/');
                        }
                        const rawThumb = normalized.thumb_url ?? null;
                        return {
                            ...normalized,
                            image_url: imageUrl,
                            thumb_url: (0, imageThumbService_1.resolveListingThumbUrl)(imageUrl, rawThumb),
                            thumb_url_db: rawThumb
                        };
                    });
                });
            }
            return rows;
        }
        catch (error) {
            console.error('Error getting related products:', error);
            throw error;
        }
    }
    async incrementViewCount(productId) {
        try {
            await database_1.db.query('UPDATE products SET view_count = view_count + 1 WHERE id = ?', [productId]);
        }
        catch (error) {
            console.error('Error incrementing view count:', error);
        }
    }
    async isInStock(productId, variantId, quantity = 1) {
        try {
            if (variantId) {
                const [rows] = await database_1.db.query('SELECT stock_quantity, track_inventory FROM product_variants WHERE id = ? AND is_active = TRUE', [variantId]);
                if (rows.length === 0)
                    return false;
                const variant = rows[0];
                return !variant.track_inventory || variant.stock_quantity >= quantity;
            }
            else {
                const [rows] = await database_1.db.query('SELECT stock_quantity, track_inventory FROM products WHERE id = ?', [productId]);
                if (rows.length === 0)
                    return false;
                const product = rows[0];
                return !product.track_inventory || product.stock_quantity >= quantity;
            }
        }
        catch (error) {
            console.error('Error checking stock:', error);
            return false;
        }
    }
    async suggestProducts(search, limit = 8) {
        const term = search.trim().slice(0, 80).replace(/[%_\\]/g, '');
        if (term.length < 2)
            return [];
        const cap = Math.min(Math.max(Math.floor(limit), 1), 8);
        const like = `%${term}%`;
        const [rows] = await database_1.db.query(`SELECT p.id, p.name, p.slug, p.price, pi.image_url, pi.thumb_url
       FROM products p
       LEFT JOIN product_images pi ON pi.id = (
         SELECT id FROM product_images
         WHERE product_id = p.id
         ORDER BY is_primary DESC, order_index ASC, id ASC
         LIMIT 1
       )
       WHERE p.is_active = 1 AND p.status = 'published'
         AND (p.name LIKE ? OR p.sku LIKE ?)
       ORDER BY p.name ASC
       LIMIT ?`, [like, like, cap]);
        return rows.map((row) => {
            const normalized = (0, productImageUrlService_1.normalizeProductImageRow)(row.id, {
                image_url: row.image_url,
                thumb_url: row.thumb_url
            });
            const imageUrl = String(normalized.image_url || '').trim().replace(/\\/g, '/');
            const image = (0, imageThumbService_1.resolveListingThumbUrl)(imageUrl, normalized.thumb_url ?? null) || imageUrl;
            const amount = Number(row.price);
            return {
                name: String(row.name || ''),
                slug: String(row.slug || ''),
                price: Number.isFinite(amount) ? amount.toFixed(2) : '0.00',
                image
            };
        });
    }
    async getProductPrice(productId, variantId) {
        try {
            const toNum = (v) => {
                if (v === null || v === undefined || v === '')
                    return NaN;
                const n = parseFloat(String(v));
                return Number.isFinite(n) ? n : NaN;
            };
            if (variantId) {
                const [rows] = await database_1.db.query(`SELECT v.price AS variant_price, p.price AS product_price
           FROM product_variants v
           INNER JOIN products p ON p.id = v.product_id
           WHERE v.id = ? AND v.product_id = ? AND v.is_active = TRUE`, [variantId, productId]);
                if (rows.length > 0) {
                    const vp = toNum(rows[0].variant_price);
                    if (!Number.isNaN(vp)) {
                        return vp;
                    }
                    const pp = toNum(rows[0].product_price);
                    if (!Number.isNaN(pp)) {
                        return pp;
                    }
                }
            }
            const [rows] = await database_1.db.query('SELECT price FROM products WHERE id = ?', [productId]);
            const p = rows.length > 0 ? toNum(rows[0].price) : NaN;
            return Number.isNaN(p) ? 0 : p;
        }
        catch (error) {
            console.error('Error getting product price:', error);
            return 0;
        }
    }
}
exports.ProductService = ProductService;
exports.default = ProductService.getInstance();
//# sourceMappingURL=productService.js.map
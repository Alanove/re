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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncBrainsStock = syncBrainsStock;
const http = __importStar(require("http"));
const https = __importStar(require("https"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
const sharp_1 = __importDefault(require("sharp"));
const database_1 = require("../config/database");
const data_paths_1 = require("../constants/data-paths");
const imageThumbService_1 = require("./imageThumbService");
const storeColumns_1 = require("../utils/storeColumns");
const PUBLISH_CATEGORIES = new Set(['cigarettes', 'cigars', 'shisha', 'spirits', 'wines', 'gifts']);
const IMAGE_DIR = process.env.BRAINS_IMAGE_DIR
    ? path.resolve(process.env.BRAINS_IMAGE_DIR)
    : path.resolve(process.cwd(), 'legacy/drinks/public_html/wp-content/uploads/product-images');
const LOG_DIR = path.resolve(process.cwd(), 'logs');
function log(message) {
    const line = `[${new Date().toISOString()}] ${message}`;
    console.log(line);
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(path.join(LOG_DIR, 'brains-sync.log'), line + '\n');
}
function errorDetail(error) {
    const err = error;
    const cause = err.cause?.code || err.cause?.message;
    return cause ? `${err.message || 'Request failed'} (${cause})` : (err.message || 'Request failed');
}
function fetchBrains(url, headers, timeoutMs) {
    return new Promise((resolve, reject) => {
        const parsed = new URL(url);
        const lib = parsed.protocol === 'https:' ? https : http;
        const req = lib.request(parsed, { method: 'GET', headers, timeout: timeoutMs }, (res) => {
            const status = res.statusCode || 0;
            if (status >= 300 && status < 400 && res.headers.location) {
                res.resume();
                const next = new URL(res.headers.location, url).toString();
                resolve(fetchBrains(next, headers, timeoutMs));
                return;
            }
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () => {
                const text = Buffer.concat(chunks).toString('utf8');
                resolve({
                    ok: status >= 200 && status < 300,
                    status,
                    text: async () => text
                });
            });
        });
        req.on('timeout', () => {
            req.destroy();
            reject(new Error(`Connection timed out after ${timeoutMs}ms`));
        });
        req.on('error', reject);
        req.end();
    });
}
function parseBrainsPayload(text) {
    const trimmed = text.replace(/^\uFEFF/, '').trim();
    const jsonAt = trimmed.indexOf('{');
    if (jsonAt !== -1 && (trimmed[jsonAt + 1] === '"' || trimmed[jsonAt + 1] === '\n' || trimmed[jsonAt + 1] === '\r')) {
        try {
            const body = JSON.parse(trimmed.slice(jsonAt));
            if (Array.isArray(body.Content))
                return body.Content;
        }
        catch {
        }
    }
    const blocks = trimmed.split(/\n\s*\[\d+\] => Array\r?\n/);
    const items = [];
    for (let i = 1; i < blocks.length; i += 1) {
        const item = {};
        const re = /\n\s*\[([A-Za-z0-9_]+)\] => ?([^\n\r]*)/g;
        let match;
        const block = `\n${blocks[i]}`;
        while ((match = re.exec(block))) {
            item[match[1]] = match[2].trim();
        }
        if (item.ProductCode || item.ProductName)
            items.push(item);
    }
    if (items.length === 0)
        throw new Error('API response has no Content array');
    return items;
}
function skuLookupKeys(sku) {
    const exact = sku.trim();
    const bare = exact.replace(/^0+(?=\d)/, '') || exact;
    return { exact, bare };
}
function slugify(value) {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}
async function fetchItems() {
    const url = process.env.BRAINS_API_URL;
    if (!url)
        throw new Error('BRAINS_API_URL is required');
    const headers = {
        Accept: 'application/json, text/html, */*',
        'User-Agent': 'Drinks4Less-BrainsSync'
    };
    const key = process.env.BRAINS_API_KEY;
    const secret = process.env.BRAINS_API_SECRET;
    if (key && secret) {
        headers.Authorization = `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`;
    }
    let lastError = 'Failed to connect to API';
    for (let attempt = 0; attempt < 10; attempt += 1) {
        log(`API START retry ${attempt} ${url}`);
        try {
            const response = await fetchBrains(url, headers, 120000);
            if (!response.ok)
                throw new Error(`HTTP ${response.status}`);
            const text = await response.text();
            const items = parseBrainsPayload(text);
            log(`API items ${items.length}`);
            return items;
        }
        catch (error) {
            lastError = errorDetail(error);
            log(`API Error: ${lastError}. Retrying (${attempt + 1}/10)`);
            await new Promise((resolve) => setTimeout(resolve, 2000));
        }
    }
    throw new Error(lastError);
}
async function categoryId(local, name, parentId) {
    const trimmed = name.trim();
    if (!trimmed)
        return null;
    const slug = slugify(trimmed);
    const [existing] = await local.query(`SELECT id FROM product_categories WHERE slug = ?`, [slug]);
    if (existing.length > 0)
        return existing[0].id;
    const [res] = await local.query(`INSERT INTO product_categories (name, slug, parent_id, is_active) VALUES (?, ?, ?, 1)`, [trimmed, slug, parentId]);
    return res.insertId;
}
async function brandId(local, name) {
    const trimmed = name.trim();
    if (!trimmed)
        return null;
    const slug = slugify(trimmed);
    const [existing] = await local.query(`SELECT id FROM brands WHERE slug = ?`, [slug]);
    if (existing.length > 0)
        return existing[0].id;
    const [res] = await local.query(`INSERT INTO brands (name, slug, is_active) VALUES (?, ?, 1)`, [trimmed, slug]);
    return res.insertId;
}
function pictureFile(productPicture, sku) {
    const names = [];
    const add = (value) => {
        const trimmed = value.trim();
        if (!trimmed || names.includes(trimmed))
            return;
        names.push(trimmed);
        const cleaned = trimmed.replace(/-scaled(?=\.[a-z0-9]+$)/i, '');
        if (cleaned !== trimmed && !names.includes(cleaned))
            names.push(cleaned);
    };
    if (productPicture)
        add(productPicture);
    if (sku) {
        add(`${sku}.jpg`);
        const bare = sku.replace(/^0+/, '');
        if (bare && bare !== sku)
            add(`${bare}.jpg`);
    }
    for (const name of names) {
        if (fs.existsSync(path.join(IMAGE_DIR, name)))
            return name;
    }
    return null;
}
async function removeStoredImage(local, productId) {
    await local.query(`DELETE FROM product_images WHERE product_id = ?`, [productId]);
    const dir = (0, data_paths_1.getProductImagesDirPath)(productId);
    if (fs.existsSync(dir))
        fs.rmSync(dir, { recursive: true, force: true });
}
async function attachImage(local, productId, filename, title) {
    const source = path.join(IMAGE_DIR, filename);
    if (!filename || !fs.existsSync(source))
        return false;
    const dir = (0, data_paths_1.getProductImagesDirPath)(productId);
    fs.mkdirSync(dir, { recursive: true });
    const destName = `${productId}.webp`;
    await (0, sharp_1.default)(source).rotate().webp({ quality: 82 }).toFile(path.join(dir, destName));
    const url = (0, data_paths_1.getProductImagePublicUrl)(productId, destName);
    const thumb = await (0, imageThumbService_1.generateThumbForPublicUrl)(url);
    const [existing] = await local.query(`SELECT id FROM product_images WHERE product_id = ? AND is_primary = 1`, [productId]);
    if (existing.length > 0) {
        await local.query(`UPDATE product_images SET image_url = ?, thumb_url = ? WHERE id = ?`, [url, thumb, existing[0].id]);
    }
    else {
        await local.query(`INSERT INTO product_images (product_id, image_url, thumb_url, is_primary, alt_text) VALUES (?, ?, ?, 1, ?)`, [productId, url, thumb, title]);
    }
    return true;
}
async function syncBrainsStock() {
    const items = await fetchItems();
    await (0, storeColumns_1.ensureStoreColumns)();
    const imagesOnDisk = fs.existsSync(IMAGE_DIR);
    if (!imagesOnDisk)
        log(`Picture folder missing at ${IMAGE_DIR}; stock updated, publish state left unchanged`);
    const local = await database_1.db.getPool().getConnection();
    let updated = 0;
    try {
        for (const item of items) {
            const sku = String(item.ProductCode || '').trim();
            const name = String(item.ProductName || '').trim();
            if (!sku || !name)
                continue;
            const qty = Number(item.AvQty || 0);
            const inStock = Number.isFinite(qty) && qty > 0;
            const price = Number(item.Saleprice || 0);
            const categoryName = String(item.Category || '');
            const parent = await categoryId(local, categoryName, null);
            const child = await categoryId(local, String(item.SubCategory || ''), parent);
            const brand = await brandId(local, String(item.Brand || ''));
            const skuKeys = skuLookupKeys(sku);
            const [existing] = await local.query(`SELECT id, slug, sku FROM products WHERE sku = ? OR sku = ? OR TRIM(LEADING '0' FROM sku) = ?`, [skuKeys.exact, skuKeys.bare, skuKeys.bare]);
            const matches = existing;
            const hadRow = matches.length > 0;
            let productId;
            const details = String(item.ProductDetails || '');
            const country = String(item.CountryOfOrigin || '').substring(0, 255);
            const fabrication = String(item.FabricationType || '').substring(0, 255);
            const values = {
                name,
                short: name,
                details,
                price: Number.isFinite(price) ? price : 0,
                qty: inStock ? Math.floor(qty) : 0,
                categoryId: child || parent,
                brand,
                country,
                fabrication
            };
            if (hadRow) {
                const exact = matches.find((row) => row.sku === skuKeys.exact) || matches[0];
                productId = exact.id;
                await local.query(`UPDATE products SET name = ?, short_description = ?, description = ?, price = ?, stock_quantity = ?, track_inventory = 1,
           category_id = COALESCE(?, category_id), brand_id = COALESCE(?, brand_id),
           country_of_origin = ?, fabrication_type = ?
           WHERE id = ?`, [values.name, values.short, values.details, values.price, values.qty, values.categoryId, values.brand, values.country, values.fabrication, productId]);
                for (const row of matches) {
                    if (row.id === productId)
                        continue;
                    await local.query(`UPDATE products SET stock_quantity = ?, track_inventory = 1 WHERE id = ?`, [values.qty, row.id]);
                }
            }
            else {
                const slug = `${slugify(name)}-${slugify(sku)}`;
                const [res] = await local.query(`INSERT INTO products (name, slug, sku, short_description, description, price, stock_quantity, track_inventory, status, is_active, category_id, brand_id, country_of_origin, fabrication_type)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'draft', 0, ?, ?, ?, ?)`, [name, slug, sku, values.short, values.details, values.price, values.qty, values.categoryId, brand, values.country, values.fabrication]);
                productId = res.insertId;
            }
            if (parent) {
                await local.query(`INSERT IGNORE INTO product_category_relations (product_id, category_id) VALUES (?, ?)`, [productId, parent]);
            }
            if (child) {
                await local.query(`INSERT IGNORE INTO product_category_relations (product_id, category_id) VALUES (?, ?)`, [productId, child]);
            }
            if (imagesOnDisk) {
                const file = pictureFile(String(item.ProductPicture || ''), sku);
                const pictured = file ? await attachImage(local, productId, file, name) : false;
                const allowed = PUBLISH_CATEGORIES.has(categoryName.trim().toLowerCase());
                const visible = pictured && allowed;
                if (!file && hadRow) {
                    await removeStoredImage(local, productId);
                    log(`Picture removed sku ${sku}`);
                }
                else if (!pictured) {
                    log(`No image for ${name} sku ${sku}`);
                }
                else if (!allowed) {
                    log(`Unpublished sku ${sku}: category ${categoryName}`);
                }
                await local.query(`UPDATE products SET status = ?, is_active = ? WHERE id = ?`, [visible ? 'published' : 'draft', visible ? 1 : 0, productId]);
            }
            if (!inStock)
                log(`${name} sku ${sku} : is out of stock`);
            updated += 1;
        }
    }
    finally {
        local.release();
    }
    log(`API END updated ${updated}`);
}
//# sourceMappingURL=brainsSyncService.js.map
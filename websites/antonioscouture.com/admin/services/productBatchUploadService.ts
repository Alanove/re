import * as fs from 'fs';
import * as path from 'path';
import AdmZip from 'adm-zip';
import { db } from '../../src/config/database';
import { DATA_PATHS, getPublicUrl } from '../../src/constants/data-paths';
import { generateThumbForPublicUrl } from '../../src/services/imageThumbService';
import { ProductManagementService } from './productManagementService';

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);
const MAX_ZIP_ENTRIES = 200;
const MAX_ZIP_UNCOMPRESSED_BYTES = 250 * 1024 * 1024;

export interface BatchMatchProduct {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
}

export interface BatchUploadFileResult {
  originalName: string;
  status: 'attached' | 'unmatched' | 'ambiguous' | 'skipped';
  productId?: number;
  productName?: string;
  productSlug?: string;
  imageUrl?: string;
  message: string;
}

export interface BatchUploadResult {
  attached: number;
  unmatched: number;
  ambiguous: number;
  skipped: number;
  files: BatchUploadFileResult[];
}

interface IncomingImage {
  originalName: string;
  absolutePath: string;
  cleanup: boolean;
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isImageFilename(filename: string): boolean {
  return IMAGE_EXTENSIONS.has(path.extname(filename).toLowerCase());
}

function lookNumberFromToken(token: string): number | null {
  const lookMatch = token.match(/(?:^|-)look-0*(\d+)(?:-|$)/);
  if (lookMatch) {
    return parseInt(lookMatch[1], 10);
  }
  const bareMatch = token.match(/^0*(\d+)$/);
  if (bareMatch) {
    return parseInt(bareMatch[1], 10);
  }
  return null;
}

function productLookNumber(product: BatchMatchProduct): number | null {
  const fromSlug = product.slug.match(/-look-0*(\d+)$/i);
  if (fromSlug) {
    return parseInt(fromSlug[1], 10);
  }
  const fromName = product.name.match(/^look\s+0*(\d+)$/i);
  if (fromName) {
    return parseInt(fromName[1], 10);
  }
  return null;
}

export class ProductBatchUploadService {
  private static instance: ProductBatchUploadService;
  private readonly productService = ProductManagementService.getInstance();

  private constructor() {}

  public static getInstance(): ProductBatchUploadService {
    if (!ProductBatchUploadService.instance) {
      ProductBatchUploadService.instance = new ProductBatchUploadService();
    }
    return ProductBatchUploadService.instance;
  }

  public async listMatchProducts(categoryId?: number): Promise<BatchMatchProduct[]> {
    const params: Array<number> = [];
    let sql = `
      SELECT p.id, p.name, p.slug, p.sku
      FROM products p
    `;
    if (categoryId) {
      sql += `
        INNER JOIN product_category_relations pcr ON pcr.product_id = p.id
        WHERE pcr.category_id = ?
      `;
      params.push(categoryId);
    }
    sql += ' ORDER BY CHAR_LENGTH(p.slug) DESC, p.id ASC';

    const [rows] = await db.query(sql, params);
    return ((rows as any[]) || []).map((row) => ({
      id: Number(row.id),
      name: String(row.name || ''),
      slug: String(row.slug || ''),
      sku: row.sku ? String(row.sku) : null
    }));
  }

  public matchProduct(
    originalName: string,
    products: BatchMatchProduct[],
    categoryScoped: boolean
  ): { product: BatchMatchProduct | null; ambiguous: boolean } {
    const token = normalizeToken(path.basename(originalName));
    if (!token) {
      return { product: null, ambiguous: false };
    }

    const slugMatches = products.filter((product) => {
      const slug = normalizeToken(product.slug);
      return slug.length > 0 && (token === slug || token.startsWith(`${slug}-`));
    });
    if (slugMatches.length === 1) {
      return { product: slugMatches[0], ambiguous: false };
    }
    if (slugMatches.length > 1) {
      return { product: null, ambiguous: true };
    }

    const skuMatches = products.filter((product) => {
      if (!product.sku) return false;
      const sku = normalizeToken(product.sku);
      return sku.length > 0 && (token === sku || token.startsWith(`${sku}-`));
    });
    if (skuMatches.length === 1) {
      return { product: skuMatches[0], ambiguous: false };
    }
    if (skuMatches.length > 1) {
      return { product: null, ambiguous: true };
    }

    if (categoryScoped) {
      const lookNumber = lookNumberFromToken(token);
      if (lookNumber !== null) {
        const lookMatches = products.filter((product) => productLookNumber(product) === lookNumber);
        if (lookMatches.length === 1) {
          return { product: lookMatches[0], ambiguous: false };
        }
        if (lookMatches.length > 1) {
          return { product: null, ambiguous: true };
        }
      }
    }

    return { product: null, ambiguous: false };
  }

  public async processUploads(
    uploadedFiles: Express.Multer.File[],
    categoryId?: number
  ): Promise<BatchUploadResult> {
    const products = await this.listMatchProducts(categoryId);
    const collected = await this.collectImages(uploadedFiles);
    try {
      const incoming = collected.images;
      const files: BatchUploadFileResult[] = [];

      incoming.sort((a, b) => a.originalName.localeCompare(b.originalName, undefined, { numeric: true }));

      for (const image of incoming) {
      try {
        const match = this.matchProduct(image.originalName, products, Boolean(categoryId));
        if (match.ambiguous) {
          files.push({
            originalName: image.originalName,
            status: 'ambiguous',
            message: 'More than one product matches this file name.'
          });
          continue;
        }
        if (!match.product) {
          files.push({
            originalName: image.originalName,
            status: 'unmatched',
            message: 'No product matched this file name.'
          });
          continue;
        }

        const stored = await this.storeProductImage(image);
        const existingImages = await this.productService.getProductImages(match.product.id);
        const [orderRows] = await db.query(
          'SELECT MAX(order_index) as max_order FROM product_images WHERE product_id = ?',
          [match.product.id]
        );
        const orderIndex = (((orderRows as any[])[0]?.max_order) ?? -1) + 1;
        const setAsPrimary = existingImages.length === 0;
        const thumbUrl = await generateThumbForPublicUrl(stored.publicUrl);

        await this.productService.addProductImage(
          match.product.id,
          null,
          stored.publicUrl,
          match.product.name,
          setAsPrimary,
          orderIndex,
          thumbUrl
        );

        files.push({
          originalName: image.originalName,
          status: 'attached',
          productId: match.product.id,
          productName: match.product.name,
          productSlug: match.product.slug,
          imageUrl: stored.publicUrl,
          message: `Attached to ${match.product.name} (${match.product.slug}).`
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to process file.';
        files.push({
          originalName: image.originalName,
          status: 'skipped',
          message
        });
      } finally {
        if (image.cleanup && fs.existsSync(image.absolutePath)) {
          try {
            fs.unlinkSync(image.absolutePath);
          } catch {
            /* ignore temp cleanup errors */
          }
        }
      }
    }

      return {
        attached: files.filter((file) => file.status === 'attached').length,
        unmatched: files.filter((file) => file.status === 'unmatched').length,
        ambiguous: files.filter((file) => file.status === 'ambiguous').length,
        skipped: files.filter((file) => file.status === 'skipped').length,
        files
      };
    } finally {
      for (const extractRoot of collected.extractRoots) {
        this.removeDirectory(extractRoot);
      }
    }
  }

  private async collectImages(uploadedFiles: Express.Multer.File[]): Promise<{ images: IncomingImage[]; extractRoots: string[] }> {
    const images: IncomingImage[] = [];
    const extractRoots: string[] = [];
    const extractRoot = path.join(DATA_PATHS.TEMP_DIR, `batch-upload-${Date.now()}`);

    try {
      for (const file of uploadedFiles) {
      const ext = path.extname(file.originalname).toLowerCase();
      if (ext === '.zip' || file.mimetype === 'application/zip' || file.mimetype === 'application/x-zip-compressed') {
        extractRoots.push(extractRoot);
        const extracted = this.extractZipImages(file.path, extractRoot);
        images.push(...extracted);
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        continue;
      }

      if (!isImageFilename(file.originalname)) {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
        continue;
      }

      images.push({
        originalName: path.basename(file.originalname),
        absolutePath: file.path,
        cleanup: true
      });
    }

      return { images, extractRoots };
    } catch (error) {
      for (const root of extractRoots) {
        this.removeDirectory(root);
      }
      throw error;
    }
  }

  private removeDirectory(directory: string): void {
    if (!fs.existsSync(directory)) {
      return;
    }
    fs.rmSync(directory, { recursive: true, force: true });
  }

  private extractZipImages(zipPath: string, extractRoot: string): IncomingImage[] {
    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries();
    if (entries.length > MAX_ZIP_ENTRIES) {
      throw new Error(`ZIP contains more than ${MAX_ZIP_ENTRIES} files.`);
    }

    if (!fs.existsSync(extractRoot)) {
      fs.mkdirSync(extractRoot, { recursive: true });
    }

    const images: IncomingImage[] = [];
    let uncompressed = 0;

    for (const entry of entries) {
      if (entry.isDirectory) {
        continue;
      }
      const entryName = entry.entryName.replace(/\\/g, '/');
      if (entryName.includes('..') || path.isAbsolute(entryName)) {
        continue;
      }
      const baseName = path.basename(entryName);
      if (!isImageFilename(baseName)) {
        continue;
      }

      const data = entry.getData();
      uncompressed += data.length;
      if (uncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error('ZIP contents are too large.');
      }

      const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}-${baseName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const destPath = path.join(extractRoot, safeName);
      fs.writeFileSync(destPath, data);
      images.push({
        originalName: baseName,
        absolutePath: destPath,
        cleanup: true
      });
    }

    return images;
  }

  private async storeProductImage(image: IncomingImage): Promise<{ publicUrl: string }> {
    if (!fs.existsSync(DATA_PATHS.IMAGES_DIR)) {
      fs.mkdirSync(DATA_PATHS.IMAGES_DIR, { recursive: true });
    }

    const ext = path.extname(image.originalName).toLowerCase() || '.jpg';
    const filename = `product-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    const destPath = path.join(DATA_PATHS.IMAGES_DIR, filename);
    fs.copyFileSync(image.absolutePath, destPath);

    if (!image.cleanup && fs.existsSync(image.absolutePath) && image.absolutePath !== destPath) {
      fs.unlinkSync(image.absolutePath);
    }

    return { publicUrl: getPublicUrl(destPath) };
  }
}

export const productBatchUploadService = ProductBatchUploadService.getInstance();

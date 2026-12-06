/**
 * View helpers for EJS templates (e.g. formatting text for display).
 */

import { publicUrlToAbsolutePath, resolveListingThumbUrl } from '../services/imageThumbService';
import * as fs from 'fs';

const REG_SUP = '<sup class="tm-sup">&reg;</sup>';

/**
 * Replaces all variations of the registered trademark symbol (®) with
 * <sup>&reg;</sup> for proper typography in HTML.
 * Handles: ® (Unicode), &reg;, &#174;, &#x00AE;, etc.
 */
export function formatTrademarks(text: string): string {
  if (typeof text !== 'string' || !text) return text;
  return text
    .replace(/&reg;/gi, REG_SUP)
    .replace(/&#174;/g, REG_SUP)
    .replace(/&#x00AE;/gi, REG_SUP)
    .replace(/\u00AE/g, REG_SUP)
    .replace(/®/g, REG_SUP);
}

/**
 * Public category cards / mega menu: prefer WebP thumb on disk or DB thumb_url; else full image_url.
 */
/**
 * Storefront money display: whole dollars without ".00" (e.g. 10 not 10.00; 9.98 stays 9.98).
 */
export function formatMoneyAmount(value: number | string | null | undefined): string {
  const num = parseFloat(String(value ?? ''));
  if (!Number.isFinite(num)) return '0';
  const s = num.toFixed(2);
  if (s.endsWith('.00')) return s.slice(0, -3);
  return s;
}

/**
 * Use a sibling .webp when one has been written next to a PNG or JPEG.
 * Remote URLs and files that are already WebP are returned unchanged.
 */
export function preferWebpPublicUrl(publicUrl: string): string {
  const raw = String(publicUrl || '').trim();
  if (!raw || /^https?:\/\//i.test(raw) || raw.startsWith('//')) return raw;
  if (/\.webp($|\?)/i.test(raw)) return raw;
  const [pathPart, query] = raw.split('?');
  if (!/\.(png|jpe?g)$/i.test(pathPart)) return raw;
  const webpPath = pathPart.replace(/\.(png|jpe?g)$/i, '.webp');
  const abs = publicUrlToAbsolutePath(webpPath);
  if (!abs || !fs.existsSync(abs)) return raw;
  return query ? `${webpPath}?${query}` : webpPath;
}

export function categoryListingImageUrl(category: {
  image_url?: string | null;
  thumb_url?: string | null;
}): string {
  const src = category?.image_url?.trim();
  if (!src) return '/images/no-image.jpg';
  const resolved = resolveListingThumbUrl(src, category?.thumb_url);
  return resolved || src;
}

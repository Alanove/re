import * as fs from 'fs';
import * as path from 'path';
import { execFile } from 'child_process';
import type { Sharp } from 'sharp';
import { DATA_PATHS } from '../constants/data-paths';

type SharpFactory = typeof import('sharp');

let sharpFactory: SharpFactory | null = null;

async function loadSharp(): Promise<SharpFactory> {
  if (sharpFactory) return sharpFactory;
  try {
    const mod = await import('sharp');
    // CJS/ESM interop: prefer default when present
    sharpFactory = ((mod as { default?: SharpFactory }).default || mod) as SharpFactory;
    return sharpFactory;
  } catch (e) {
    console.error(
      'imageThumbService: failed to load sharp',
      {
        platform: process.platform,
        arch: process.arch,
        node: process.version,
      },
      e
    );
    throw e;
  }
}

/** 3:4 portrait listing thumb — scale both dimensions together if higher-res is needed. */
export const THUMB_WIDTH = 900;
export const THUMB_HEIGHT = 1200;
const WEBP_QUALITY = 82;
const THUMB_ASPECT = THUMB_WIDTH / THUMB_HEIGHT;
/** Fallback when blurred fill composite fails. */
const THUMB_PAD_FALLBACK_BG = { r: 255, g: 255, b: 255, alpha: 1 as const };
const THUMB_BLUR_SIGMA = 28;

export type ThumbCropMode = 'pad' | 'cover-centre' | 'cover-attention';

/**
 * Tall portrait on-model shots are narrower than 3:4 — cover crop trims head/feet.
 * Fill side gaps with a blurred cover of the same image; white only as fallback.
 * Wider sources use horizontal cover + attention.
 */
export function resolveThumbCropMode(sourceWidth: number, sourceHeight: number): ThumbCropMode {
  if (sourceWidth <= 0 || sourceHeight <= 0) return 'cover-centre';
  const sourceAspect = sourceWidth / sourceHeight;
  if (sourceAspect < THUMB_ASPECT - 0.02) return 'pad';
  if (sourceAspect > THUMB_ASPECT + 0.02) return 'cover-attention';
  return 'cover-centre';
}

async function writePaddedListingThumb(sharp: SharpFactory, rotated: Sharp, thumbAbs: string): Promise<void> {
  const { data, info } = await rotated
    .clone()
    .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'inside' })
    .toBuffer({ resolveWithObject: true });

  const padLeft = Math.floor((THUMB_WIDTH - info.width) / 2);
  const padTop = Math.floor((THUMB_HEIGHT - info.height) / 2);

  if (info.width === THUMB_WIDTH && info.height === THUMB_HEIGHT) {
    await sharp(data).webp({ quality: WEBP_QUALITY }).toFile(thumbAbs);
    return;
  }

  try {
    const background = await rotated
      .clone()
      .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover', position: 'centre' })
      .blur(THUMB_BLUR_SIGMA)
      .toBuffer();

    await sharp(background)
      .composite([{ input: data, left: padLeft, top: padTop }])
      .webp({ quality: WEBP_QUALITY })
      .toFile(thumbAbs);
  } catch {
    const padRight = THUMB_WIDTH - info.width - padLeft;
    const padBottom = THUMB_HEIGHT - info.height - padTop;
    await sharp(data)
      .extend({
        top: padTop,
        bottom: padBottom,
        left: padLeft,
        right: padRight,
        background: THUMB_PAD_FALLBACK_BG,
      })
      .webp({ quality: WEBP_QUALITY })
      .toFile(thumbAbs);
  }
}

async function writeListingThumb(sharp: SharpFactory, rotated: Sharp, thumbAbs: string, mode: ThumbCropMode): Promise<void> {
  if (mode === 'pad') {
    await writePaddedListingThumb(sharp, rotated, thumbAbs);
    return;
  }

  const position = mode === 'cover-attention' ? 'attention' : 'centre';
  await rotated
    .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover', position })
    .webp({ quality: WEBP_QUALITY })
    .toFile(thumbAbs);
}

/**
 * Public site URL path (e.g. /images/foo.jpg) → absolute path under public/.
 */
export function publicUrlToAbsolutePath(publicUrl: string): string | null {
  if (!publicUrl || typeof publicUrl !== 'string') return null;
  let u = publicUrl.trim();
  if (!u) return null;
  if (/^https?:\/\//i.test(u) || u.startsWith('//')) return null;
  u = u.replace(/\\/g, '/').replace(/^\/+/, '/');
  if (!u.startsWith('/')) u = '/' + u;
  return path.join(DATA_PATHS.PUBLIC_DIR, u.replace(/^\//, ''));
}

/**
 * Given a source image public URL, return the canonical thumb public URL (WebP under .../thumbs/).
 */
export function thumbPublicUrlFromSourcePublicUrl(imagePublicUrl: string): string {
  let u = imagePublicUrl.trim().replace(/\\/g, '/');
  if (!u.startsWith('/')) u = '/' + u;
  const dirname = path.posix.dirname(u);
  const base = path.posix.basename(u);
  const ext = path.posix.extname(base);
  const nameWithout = ext ? base.slice(0, -ext.length) : base;
  const thumbName = `${nameWithout}.webp`;
  if (dirname === '/' || dirname === '.') {
    return `/thumbs/${thumbName}`;
  }
  return `${dirname}/thumbs/${thumbName}`;
}

function absolutePathToPublicRelative(absFilePath: string): string | null {
  const norm = path.normalize(absFilePath);
  const pub = path.normalize(DATA_PATHS.PUBLIC_DIR);
  if (!norm.toLowerCase().startsWith(pub.toLowerCase())) return null;
  return path.relative(pub, norm).replace(/\\/g, '/');
}

/**
 * Generate a 3:4 WebP listing thumb under a `thumbs` subfolder.
 * Returns public thumb URL or null.
 */
export async function generateThumbForPublicUrl(imagePublicUrl: string): Promise<string | null> {
  const absSource = publicUrlToAbsolutePath(imagePublicUrl);
  if (!absSource || !fs.existsSync(absSource)) return null;

  const rel = absolutePathToPublicRelative(absSource);
  if (!rel) return null;

  const lower = absSource.toLowerCase();
  if (lower.endsWith('.svg')) return null;

  const posixDir = path.posix.dirname(rel.replace(/\\/g, '/'));
  const baseName = path.basename(absSource, path.extname(absSource));
  const thumbDirAbs = path.join(DATA_PATHS.PUBLIC_DIR, posixDir, 'thumbs');
  if (!fs.existsSync(thumbDirAbs)) {
    fs.mkdirSync(thumbDirAbs, { recursive: true });
  }
  const thumbAbs = path.join(thumbDirAbs, `${baseName}.webp`);

  try {
    const sharp = await loadSharp();
    const rotated = sharp(absSource).rotate();
    const meta = await rotated.metadata();
    const mode = resolveThumbCropMode(meta.width ?? 0, meta.height ?? 0);
    await writeListingThumb(sharp, rotated, thumbAbs, mode);
    invalidateThumbExistsCache(thumbAbs);
  } catch (e) {
    console.error('imageThumbService: sharp failed for', absSource, e);
    return null;
  }

  return thumbPublicUrlFromSourcePublicUrl('/' + rel.replace(/\\/g, '/'));
}

export function deleteThumbFileForSourceImageUrl(imagePublicUrl: string | null | undefined): void {
  if (!imagePublicUrl) return;
  const thumbUrl = thumbPublicUrlFromSourcePublicUrl(imagePublicUrl);
  deleteThumbFileByThumbUrl(thumbUrl);
}

export function deleteThumbFileByThumbUrl(thumbPublicUrl: string | null | undefined): void {
  if (!thumbPublicUrl) return;
  const abs = publicUrlToAbsolutePath(thumbPublicUrl);
  if (abs && fs.existsSync(abs)) {
    try {
      fs.unlinkSync(abs);
      invalidateThumbExistsCache(abs);
    } catch {
      /* ignore */
    }
  }
}

const EXISTS_CACHE_TTL_MS = 60_000;
const fileExistsCache = new Map<string, { exists: boolean; expires: number }>();

function cachedFileExists(absPath: string): boolean {
  const now = Date.now();
  const cached = fileExistsCache.get(absPath);
  if (cached && now < cached.expires) {
    return cached.exists;
  }
  const exists = fs.existsSync(absPath);
  fileExistsCache.set(absPath, { exists, expires: now + EXISTS_CACHE_TTL_MS });
  return exists;
}

export function invalidateThumbExistsCache(absPath?: string): void {
  if (absPath) {
    fileExistsCache.delete(absPath);
  } else {
    fileExistsCache.clear();
  }
}

/**
 * Given a local PNG/JPG image URL (e.g. a hero poster PNG), return its sibling
 * `.webp` URL if a compressed WebP exists on disk; otherwise return the original URL.
 */
export function preferSiblingWebpUrl(publicUrl: string | null | undefined): string {
  if (!publicUrl || typeof publicUrl !== 'string') return '';
  const trimmed = publicUrl.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('//')) {
    return trimmed;
  }
  if (!/\.(png|jpe?g)$/i.test(trimmed)) {
    return trimmed;
  }
  const webpUrl = trimmed.replace(/\.(png|jpe?g)$/i, '.webp');
  const absWebp = publicUrlToAbsolutePath(webpUrl);
  if (absWebp && cachedFileExists(absWebp)) {
    return webpUrl;
  }
  return trimmed;
}

/**
 * For listing UIs: prefer DB thumb_url if the file exists; else use conventional .../thumbs/*.webp if present.
 * Returns null if no thumb file exists (caller falls back to full image_url).
 */
export function resolveListingThumbUrl(
  imagePublicUrl: string,
  dbThumbUrl: string | null | undefined
): string | null {
  const norm = (u: string) => {
    let s = u.trim().replace(/\\/g, '/');
    if (!s) return '';
    if (!s.startsWith('/')) s = '/' + s;
    return s.replace(/\/+/g, '/');
  };

  if (dbThumbUrl) {
    const u = norm(dbThumbUrl);
    if (u) {
      const abs = publicUrlToAbsolutePath(u);
      if (abs && cachedFileExists(abs)) return u;
    }
  }

  const src = norm(imagePublicUrl || '');
  if (!src) return null;
  const candidate = thumbPublicUrlFromSourcePublicUrl(src);
  const absCandidate = publicUrlToAbsolutePath(candidate);
  if (absCandidate && cachedFileExists(absCandidate)) return candidate;
  return null;
}

const pendingVideoPosters = new Set<string>();

/**
 * Derive conventional sibling WebP poster URL for a local video URL
 * (e.g. /images/home-content/foo.mp4 -> /images/home-content/foo.poster.webp).
 */
export function videoSiblingPosterUrl(videoPublicUrl: string | null | undefined): string | null {
  if (!videoPublicUrl || typeof videoPublicUrl !== 'string') return null;
  const trimmed = videoPublicUrl.trim().replace(/\\/g, '/');
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('//')) return null;
  const normalized = trimmed.startsWith('/') ? trimmed : '/' + trimmed;
  if (!/\.(mp4|m4v|webm|ogv|mov)$/i.test(normalized)) return null;
  return normalized.replace(/\.(mp4|m4v|webm|ogv|mov)$/i, '.poster.webp');
}

/**
 * Returns the sibling `.poster.webp` URL for a local video if it already exists on disk.
 */
export function resolveVideoSiblingPosterUrl(videoPublicUrl: string | null | undefined): string | null {
  const posterUrl = videoSiblingPosterUrl(videoPublicUrl);
  if (!posterUrl) return null;
  const abs = publicUrlToAbsolutePath(posterUrl);
  if (abs && cachedFileExists(abs)) return posterUrl;
  return null;
}

/**
 * Best-effort async extraction of a video frame into `<video>.poster.webp` using ffmpeg + sharp.
 * Safe no-op if the poster already exists, extraction is in flight, or ffmpeg is unavailable.
 */
export function ensureVideoPosterWebp(
  videoPublicUrl: string | null | undefined,
  onCreated?: () => void
): void {
  const posterUrl = videoSiblingPosterUrl(videoPublicUrl);
  if (!posterUrl || !videoPublicUrl) return;
  const absVideo = publicUrlToAbsolutePath(videoPublicUrl);
  const absPoster = publicUrlToAbsolutePath(posterUrl);
  if (!absVideo || !absPoster) return;
  if (cachedFileExists(absPoster) || !fs.existsSync(absVideo)) return;
  if (pendingVideoPosters.has(absPoster)) return;

  pendingVideoPosters.add(absPoster);
  const tmpJpg = `${absPoster}.tmp.jpg`;

  const extractAt = (seekSec: string, onFail?: () => void) => {
    execFile(
      'ffmpeg',
      ['-y', '-ss', seekSec, '-i', absVideo, '-vframes', '1', '-q:v', '2', tmpJpg],
      { timeout: 15_000 },
      async (err) => {
        if (err || !fs.existsSync(tmpJpg) || fs.statSync(tmpJpg).size === 0) {
          if (fs.existsSync(tmpJpg)) {
            try { fs.unlinkSync(tmpJpg); } catch {}
          }
          if (onFail) {
            onFail();
          } else {
            pendingVideoPosters.delete(absPoster);
          }
          return;
        }
        try {
          const sharp = await loadSharp();
          await sharp(tmpJpg)
            .rotate()
            .resize({ width: 1400, height: 1800, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 84, effort: 4 })
            .toFile(absPoster);
          invalidateThumbExistsCache(absPoster);
          if (typeof onCreated === 'function') {
            try { onCreated(); } catch {}
          }
        } catch (sharpErr) {
          console.error('imageThumbService: video poster sharp failed for', absVideo, sharpErr);
        } finally {
          if (fs.existsSync(tmpJpg)) {
            try { fs.unlinkSync(tmpJpg); } catch {}
          }
          pendingVideoPosters.delete(absPoster);
        }
      }
    );
  };

  // Try 0.8s in (skips fade-in from black), fallback to first frame 0s for very short clips
  extractAt('0.8', () => extractAt('0'));
}

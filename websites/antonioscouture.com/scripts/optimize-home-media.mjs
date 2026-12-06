/**
 * Optimize homepage hero & home-content media in-place:
 *  - Converts .png posters in public/images/slide/ and public/images/home-content/
 *    to sibling .webp files (original PNG kept as fallback; templates auto-prefer .webp).
 *  - Re-encodes .mp4 background loops with H.264 +faststart, no audio (-an),
 *    only replacing when the compressed output is meaningfully smaller.
 *
 * Usage:
 *   node scripts/optimize-home-media.mjs
 *   node scripts/optimize-home-media.mjs --dry-run
 */

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const dryRun = process.argv.includes('--dry-run');
const postersOnly = process.argv.includes('--posters-only');

const TARGET_DIRS = [
  path.join(projectRoot, 'public', 'images', 'slide'),
  path.join(projectRoot, 'public', 'images', 'home-content'),
];

function fmtMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function probeVideo(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      [
        '-v', 'error',
        '-select_streams', 'v:0',
        '-show_entries', 'stream=width,height',
        '-of', 'csv=p=0:s=x',
        filePath,
      ],
      { encoding: 'utf8' }
    ).trim();
    const [w, h] = out.split('x').map((n) => parseInt(n, 10));
    return { width: Number.isFinite(w) ? w : 0, height: Number.isFinite(h) ? h : 0 };
  } catch {
    return { width: 0, height: 0 };
  }
}

async function convertPngToWebp(pngPath) {
  const webpPath = pngPath.replace(/\.png$/i, '.webp');
  const origSize = fs.statSync(pngPath).size;
  if (dryRun) {
    console.log(`[dry-run] PNG -> WebP: ${path.basename(pngPath)} (${fmtMB(origSize)})`);
    return;
  }
  await sharp(pngPath)
    .rotate()
    .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toFile(webpPath);
  const newSize = fs.statSync(webpPath).size;
  console.log(`PNG -> WebP: ${path.basename(pngPath)} (${fmtMB(origSize)}) -> ${path.basename(webpPath)} (${fmtMB(newSize)})`);
}

function optimizeMp4(mp4Path) {
  const origSize = fs.statSync(mp4Path).size;
  const { width, height } = probeVideo(mp4Path);
  const maxDim = Math.max(width, height);
  // Pick bitrate cap based on resolution so 1080p stays crisp while narrow portrait videos stay lean
  let maxrate = '1400k';
  let bufsize = '2800k';
  let crf = '25';
  if (maxDim >= 1600) {
    maxrate = '1800k';
    bufsize = '3600k';
    crf = '26';
  } else if (maxDim > 0 && maxDim <= 900) {
    maxrate = '600k';
    bufsize = '1200k';
    crf = '26';
  }

  if (dryRun) {
    console.log(`[dry-run] MP4: ${path.basename(mp4Path)} (${width}x${height}, ${fmtMB(origSize)}, crf=${crf}, maxrate=${maxrate})`);
    return;
  }

  const tmpPath = `${mp4Path}.opt.tmp.mp4`;
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i', mp4Path,
        '-an',
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-preset', 'slow',
        '-crf', crf,
        '-maxrate', maxrate,
        '-bufsize', bufsize,
        '-movflags', '+faststart',
        tmpPath,
      ],
      { stdio: 'pipe' }
    );

    const newSize = fs.statSync(tmpPath).size;
    if (newSize > 0 && newSize < origSize * 0.95) {
      fs.renameSync(tmpPath, mp4Path);
      const savedPct = (((origSize - newSize) / origSize) * 100).toFixed(1);
      console.log(`MP4 optimized: ${path.basename(mp4Path)} ${fmtMB(origSize)} -> ${fmtMB(newSize)} (-${savedPct}%)`);
    } else {
      fs.unlinkSync(tmpPath);
      console.log(`MP4 kept as-is: ${path.basename(mp4Path)} (${fmtMB(origSize)}, already optimal)`);
    }
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try { fs.unlinkSync(tmpPath); } catch {}
    }
    console.error(`Failed optimizing ${path.basename(mp4Path)}:`, err.message);
  }
}

async function extractVideoPoster(mp4Path) {
  const posterPath = mp4Path.replace(/\.mp4$/i, '.poster.webp');
  if (dryRun) {
    console.log(`[dry-run] Video poster: ${path.basename(mp4Path)} -> ${path.basename(posterPath)}`);
    return;
  }
  const tmpJpg = `${posterPath}.tmp.jpg`;
  const tryExtract = (seekSec) => {
    try {
      execFileSync(
        'ffmpeg',
        ['-y', '-ss', seekSec, '-i', mp4Path, '-vframes', '1', '-q:v', '2', tmpJpg],
        { stdio: 'pipe' }
      );
      return fs.existsSync(tmpJpg) && fs.statSync(tmpJpg).size > 0;
    } catch {
      return false;
    }
  };
  try {
    const ok = tryExtract('0.8') || tryExtract('0');
    if (!ok) {
      console.warn(`Could not extract poster frame for ${path.basename(mp4Path)}`);
      return;
    }
    await sharp(tmpJpg)
      .rotate()
      .resize({ width: 1400, height: 1800, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84, effort: 5 })
      .toFile(posterPath);
    const sz = fs.statSync(posterPath).size;
    console.log(`Video poster: ${path.basename(mp4Path)} -> ${path.basename(posterPath)} (${fmtMB(sz)})`);
  } finally {
    if (fs.existsSync(tmpJpg)) {
      try { fs.unlinkSync(tmpJpg); } catch {}
    }
  }
}

async function main() {
  for (const dir of TARGET_DIRS) {
    if (!fs.existsSync(dir)) continue;
    const isHomeContent = dir.endsWith('home-content');
    const entries = fs.readdirSync(dir);
    for (const name of entries) {
      const fullPath = path.join(dir, name);
      if (!fs.statSync(fullPath).isFile()) continue;
      if (/\.png$/i.test(name)) {
        if (!postersOnly) await convertPngToWebp(fullPath);
      } else if (/\.mp4$/i.test(name) && !name.endsWith('.opt.tmp.mp4')) {
        if (!postersOnly) optimizeMp4(fullPath);
        if (isHomeContent) {
          await extractVideoPoster(fullPath);
        }
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

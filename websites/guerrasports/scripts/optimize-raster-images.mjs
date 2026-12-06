/**
 * One-off WebP pass for rasters that skipped the upload pipeline.
 * Quality stays at 82. Listing thumbs are not touched.
 *
 *   node scripts/optimize-raster-images.mjs
 *   node scripts/optimize-raster-images.mjs --dry-run
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const QUALITY = 82;
const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dryRun = process.argv.includes('--dry-run');

const jobs = [
  { dir: path.join(siteRoot, 'public', 'images', 'slide'), maxWidth: 1600 },
  { dir: path.join(siteRoot, 'public', 'images', 'homepage'), maxWidth: 1600 },
  { dir: path.join(siteRoot, 'public', 'images'), maxWidth: 520, filePattern: /^logo-/i },
];

const rasterExt = new Set(['.png', '.jpg', '.jpeg']);

async function convertFile(filePath, maxWidth) {
  const ext = path.extname(filePath).toLowerCase();
  if (!rasterExt.has(ext)) return;
  const dest = filePath.slice(0, -ext.length) + '.webp';
  const before = fs.statSync(filePath).size;
  if (dryRun) {
    console.log(`would write ${path.relative(siteRoot, dest)} from ${before} bytes`);
    return;
  }
  const meta = await sharp(filePath, { failOn: 'none' }).metadata();
  let pipeline = sharp(filePath, { failOn: 'none' }).rotate();
  if (meta.width && meta.width > maxWidth) {
    pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true });
  }
  await pipeline.webp({ quality: QUALITY }).toFile(dest);
  const after = fs.statSync(dest).size;
  if (after >= before) {
    fs.unlinkSync(dest);
    console.log(`kept ${path.relative(siteRoot, filePath)} (${before} bytes, webp was ${after})`);
    return;
  }
  console.log(`${path.relative(siteRoot, dest)} ${before} -> ${after}`);
}

for (const job of jobs) {
  if (!fs.existsSync(job.dir)) continue;
  const names = fs.readdirSync(job.dir);
  for (const name of names) {
    if (job.filePattern && !job.filePattern.test(name)) continue;
    const full = path.join(job.dir, name);
    if (!fs.statSync(full).isFile()) continue;
    await convertFile(full, job.maxWidth);
  }
}

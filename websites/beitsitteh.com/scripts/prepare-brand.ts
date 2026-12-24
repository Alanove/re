import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { PATHS } from '../src/config/paths.js';
import { imageProcessingService, type ImagePreset } from '../src/services/imageProcessingService.js';

const siteDir = path.join(PATHS.uploads, 'site');

async function saveBuffer(buffer: Buffer, destBase: string, preset: ImagePreset): Promise<void> {
  const processed = await imageProcessingService.process(buffer, preset, destBase);
  const mainName = `${destBase}${processed.extension}`;
  await writeFile(path.join(siteDir, mainName), processed.main.buffer);
  if (processed.thumb) {
    await writeFile(path.join(siteDir, `${destBase}-thumb.webp`), processed.thumb.buffer);
  }
  console.info(`Wrote /uploads/site/${mainName} (${processed.main.width}x${processed.main.height})`);
}

async function save(source: string, destBase: string, preset: ImagePreset): Promise<void> {
  await saveBuffer(await readFile(source), destBase, preset);
}

async function saveTrimmed(source: string, destBase: string, preset: ImagePreset): Promise<void> {
  const trimmed = await sharp(await readFile(source)).trim({ threshold: 12 }).png().toBuffer();
  await saveBuffer(trimmed, destBase, preset);
}

async function main(): Promise<void> {
  await mkdir(siteDir, { recursive: true });
  const docs = path.join(PATHS.root, 'docs');
  const extracted = path.join(PATHS.root, 'content', 'source-images');

  // Brand marks & etched grandmother portraits
  await saveTrimmed(path.join(docs, 'Beit Sitteh logo variations-02.png'), 'logo', 'logo');
  await saveTrimmed(path.join(docs, 'Beit Sitteh logo variations-03.png'), 'logo-olive', 'logo');
  await saveTrimmed(path.join(docs, 'Beit Sitteh logo variations-06.png'), 'portrait', 'logo');
  await saveTrimmed(path.join(docs, 'Beit Sitteh logo variations-01.png'), 'portrait-en', 'logo');

  // Favicon cropped from grandmother portrait
  const portrait = await readFile(path.join(docs, 'Beit Sitteh logo variations-06.png'));
  const meta = await sharp(portrait).metadata();
  const width = meta.width ?? 512;
  const height = meta.height ?? 512;
  const size = Math.min(width, height);
  const cropped = await sharp(portrait)
    .extract({
      left: Math.round((width - size) / 2),
      top: Math.max(0, Math.round((height - size) / 2) - Math.round(height * 0.06)),
      width: size,
      height: size
    })
    .png()
    .toBuffer();
  await saveBuffer(cropped, 'favicon', 'favicon');

  // Authentic restaurant photography from docs/
  await save(path.join(docs, 'interior 1.jpg'), 'interior-garden', 'hero');
  await save(path.join(docs, 'interior 2.jpg'), 'interior-bar', 'hero');
  await save(path.join(docs, 'interior 3.jpg'), 'interior-hall', 'hero');
  await save(path.join(docs, 'interrior 5.jpg'), 'interior-spirits', 'gallery');
  await save(path.join(docs, 'front to be used for location or contact.jpg'), 'front-exterior', 'hero');
  await save(path.join(docs, 'b883a49f-5ca0-42a6-bbdd-670159a4b6e8.jpg'), 'poster-stone', 'gallery');
  await save(path.join(docs, 'sitteh-sayings-breakfast.png'), 'sitteh-breakfast', 'hero');
  await save(path.join(docs, 'sitteh-sayings-mezze.png'), 'sitteh-mezze', 'hero');
  await save(path.join(docs, 'WhatsApp Image 2026-12-21 at 14.38.22.jpeg'), 'triptych-arches', 'hero');

  // Legacy aliases kept for backwards compatibility
  await save(path.join(docs, 'WhatsApp Image 2026-12-21 at 14.38.22.jpeg'), 'hero-interior', 'hero');
  await save(path.join(extracted, 'flyer-1.png'), 'flyer-house', 'hero');
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

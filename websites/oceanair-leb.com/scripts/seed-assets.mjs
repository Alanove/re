import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'proposals/revised/assets');
const out = path.join(root, 'public/uploads');
const dirs = ['site', 'home/slides', 'home/about', 'home/memberships', 'pages'];
for (const d of dirs) fs.mkdirSync(path.join(out, d), { recursive: true });

async function toWebp(input, dest, { width, height, fit = 'inside' } = {}) {
  let img = sharp(input).rotate();
  if (width || height) img = img.resize({ width, height, fit, withoutEnlargement: true });
  await img.webp({ quality: 84 }).toFile(dest);
  const m = await sharp(dest).metadata();
  console.log(path.relative(out, dest), m.width, m.height);
}

await toWebp(path.join(src, 'logo.svg'), path.join(out, 'site/logo.webp'), { width: 600 });
await sharp(path.join(src, 'logo.svg'))
  .resize(512, 512, { fit: 'contain', background: { r: 14, g: 115, b: 185, alpha: 1 } })
  .png()
  .toFile(path.join(out, 'site/favicon.png'));
console.log('favicon ok');

for (let i = 1; i <= 6; i += 1) {
  const base = path.join(src, 'img', `slider-${i}.webp`);
  await toWebp(base, path.join(out, `home/slides/slider-${i}.webp`), { width: 2000 });
  await toWebp(base, path.join(out, `home/slides/slider-${i}-thumb.webp`), {
    width: 480,
    height: 320,
    fit: 'cover'
  });
}

for (const name of ['member-wwa', 'member-fiata', 'member-lfs']) {
  await toWebp(
    path.join(src, 'img', `${name}.webp`),
    path.join(out, `home/memberships/${name}.webp`),
    { width: 420 }
  );
}

for (const name of [
  'port',
  'team',
  'container-ship',
  'hero-ship',
  'warehouse',
  'air',
  'truck',
  'relocation'
]) {
  const f = path.join(src, 'img', `${name}.webp`);
  if (!fs.existsSync(f)) continue;
  await toWebp(f, path.join(out, `pages/${name}.webp`), { width: 1600 });
  const thumb = path.join(src, 'img', `${name}-thumb.webp`);
  if (fs.existsSync(thumb)) {
    await toWebp(thumb, path.join(out, `pages/${name}-thumb.webp`), {
      width: 480,
      height: 320,
      fit: 'cover'
    });
  }
}

console.log('assets ready');

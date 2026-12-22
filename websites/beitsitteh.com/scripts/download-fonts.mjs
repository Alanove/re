import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public', 'fonts');

const faces = [
  { family: 'Amiri', slug: 'amiri', weights: '400;700', subsets: ['arabic', 'latin'] },
  { family: 'Cormorant Garamond', slug: 'cormorant-garamond', weights: '500;600;700', subsets: ['latin', 'latin-ext'] },
  { family: 'Noto Naskh Arabic', slug: 'noto-naskh-arabic', weights: '400;700', subsets: ['arabic', 'latin', 'latin-ext'] },
  { family: 'Readex Pro', slug: 'readex-pro', weights: '300;400;500;600;700', subsets: ['arabic', 'latin', 'latin-ext'] }
];

const ua =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function download(url, dest) {
  const response = await fetch(url, { headers: { 'User-Agent': ua } });
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }
  await writeFile(dest, Buffer.from(await response.arrayBuffer()));
}

await mkdir(outDir, { recursive: true });

for (const face of faces) {
  const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(face.family)}:wght@${face.weights}&display=swap`;
  const cssResponse = await fetch(cssUrl, { headers: { 'User-Agent': ua } });
  if (!cssResponse.ok) {
    throw new Error(`Failed to load CSS for ${face.family}: ${cssResponse.status}`);
  }
  const css = await cssResponse.text();
  const blocks = [...css.matchAll(/\/\*\s*([a-z0-9-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/gi)];

  // Collect by subset + weight so static fonts like Amiri get both 400 and 700, while variable fonts keep single file
  const bySubset = new Map();
  for (const [, subset, body] of blocks) {
    if (!face.subsets.includes(subset)) continue;
    const urlMatch = /url\(([^)]+)\)/.exec(body);
    const weightMatch = /font-weight:\s*([^;]+);/.exec(body);
    if (!urlMatch) continue;
    const url = urlMatch[1].replace(/['"]/g, '');
    const weight = (weightMatch ? weightMatch[1].trim() : '400').replace(/\s+/g, '-');
    if (!bySubset.has(subset)) bySubset.set(subset, new Map());
    bySubset.get(subset).set(weight, url);
  }

  for (const subset of face.subsets) {
    const entries = bySubset.get(subset);
    if (!entries || entries.size === 0) {
      throw new Error(`Missing ${subset} subset for ${face.family}`);
    }
    if (entries.size === 1) {
      const [, url] = [...entries.entries()][0];
      const dest = path.join(outDir, `${face.slug}-${subset}.woff2`);
      await download(url, dest);
      console.info(`Saved ${path.relative(root, dest)}`);
    } else {
      for (const [weight, url] of entries.entries()) {
        const dest = path.join(outDir, `${face.slug}-${weight}-${subset}.woff2`);
        await download(url, dest);
        console.info(`Saved ${path.relative(root, dest)}`);
      }
    }
  }
}

console.info('Fonts downloaded.');

// Copies the self-hosted variable fonts (OFL licence) from node_modules into public/fonts.
// Run with `npm run fonts:build` after changing a @fontsource-variable package. The output is committed.
import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'fonts');

const files = [
  ['@fontsource-variable/hanken-grotesk', 'hanken-grotesk-latin-wght-normal.woff2'],
  ['@fontsource-variable/inter', 'inter-latin-wght-normal.woff2'],
  ['@fontsource-variable/jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2']
];

await mkdir(out, { recursive: true });
for (const [pkg, file] of files) {
  await cp(path.join(root, 'node_modules', ...pkg.split('/'), 'files', file), path.join(out, file));
  console.info(`  ${file}`);
}
console.info('Fonts copied to public/fonts.');

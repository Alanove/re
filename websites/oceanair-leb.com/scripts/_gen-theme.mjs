import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const css = fs.readFileSync(path.join(root, 'proposals/revised/styles.css'), 'utf8');
const tokens = css.match(/:root\s*\{[\s\S]*?\}/)?.[0] ?? '';
const rest = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/:root\s*\{[\s\S]*?\}/, '').trim();
fs.writeFileSync(path.join(root, 'public/scss/_tokens.scss'), `${tokens}\n`);
fs.writeFileSync(path.join(root, 'public/scss/_site.scss'), `${rest}\n`);
fs.writeFileSync(path.join(root, 'public/scss/main.scss'), "@use 'tokens';\n@use 'site';\n");
let js = fs.readFileSync(path.join(root, 'proposals/revised/main.js'), 'utf8');
js = js.replace("const API_BASE = '/proposals/oceanair/api'", "const API_BASE = '/api'");
fs.mkdirSync(path.join(root, 'public/js'), { recursive: true });
fs.writeFileSync(path.join(root, 'public/js/site.js'), js);
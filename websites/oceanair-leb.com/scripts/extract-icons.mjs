import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = fs.readFileSync(path.join(root, 'proposals/revised/sailing-schedule.html'), 'utf8');
const match = html.match(/<svg width="0" height="0"[\s\S]*?<\/svg>/);
if (!match) {
  throw new Error('sprite not found');
}
fs.writeFileSync(path.join(root, 'views/partials/icons.ejs'), `${match[0]}\n`);
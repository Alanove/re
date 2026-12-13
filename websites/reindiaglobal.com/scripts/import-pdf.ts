import 'dotenv/config';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import sharp from 'sharp';
import { z } from 'zod';
import { DATA_FILES, PATHS } from '../src/config/paths.js';
import { loadTransformConfig, resolveFromSite } from '../src/config/transform.js';
import {
  brandsFileSchema,
  categoriesFileSchema,
  homeSchema,
  menusFileSchema,
  officesFileSchema,
  pageImagesFileSchema,
  pagesFileSchema,
  productsFileSchema,
  redirectsFileSchema,
  settingsSchema,
  type Category,
  type Home,
  type Menu,
  type MenuItem,
  type Page,
  type Product
} from '../src/domain/models.js';
import { mediaRepository } from '../src/repositories/mediaRepository.js';
import { imageProcessingService } from '../src/services/imageProcessingService.js';
import { mediaService } from '../src/services/mediaService.js';

/*
 * One-off importer for the R&E India brochure PDF. It reads the text and the six product photos from the PDF,
 * the site copy the PDF does not hold from content/seed.json, and writes the CMS data files and uploads.
 * It never touches data/users.json or data/submissions.json. Re-run with --force to replace imported data.
 */

const FORCE = process.argv.includes('--force');
const SOURCE_IMAGES = path.join(PATHS.root, 'content', 'source-images');

const linkSeed = z.object({ label: z.string(), url: z.string() });
const menuEntry = z.object({ title: z.string(), url: z.string() });
const seedSchema = z.object({
  settings: z.record(z.string(), z.unknown()),
  pages: z.record(z.string(), z.object({ title: z.string(), icon: z.string(), summary: z.string() })),
  industryIcons: z.record(z.string(), z.string()),
  categoryIcons: z.record(z.string(), z.string()),
  home: z.object({
    hero: z.object({ sourceImage: z.string(), title: z.string(), text: z.string(), primary: linkSeed, secondary: linkSeed }),
    about: z.object({ title: z.string(), statLabel: z.string(), cta: linkSeed }),
    whyUs: z.object({ title: z.string(), intro: z.string(), items: z.array(z.object({ title: z.string(), text: z.string(), icon: z.string() })) }),
    industries: z.object({ title: z.string(), intro: z.string() }),
    categories: z.object({ title: z.string(), intro: z.string() }),
    contact: z.object({ title: z.string(), intro: z.string() })
  }),
  menus: z.object({ main: z.array(menuEntry), footer: z.array(menuEntry) })
});
type Seed = z.infer<typeof seedSchema>;

interface Line {
  page: number;
  x: number;
  y: number;
  text: string;
  bold: boolean;
  bullet: boolean;
}

interface Block {
  kind: 'p' | 'li';
  text: string;
}

interface Section {
  heading: string;
  blocks: Block[];
  subtypes: { title: string; text: string }[];
}

interface Family {
  title: string;
  page: number;
  sections: Section[];
}

interface Industry {
  name: string;
  applications: string[];
}

const KNOWN_HEADINGS = /^(Overview|Key Features|Applications|Benefits|System Components|Why Choose .+|Contact Us)$/;
const SUBTYPE_HEADING = /^(Types of .+|.+ Technologies|.+ Processes)$/;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function clean(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/([a-z])- ([a-z])/g, '$1-$2').trim();
}

async function readPdf(file: string): Promise<{ lines: Line[]; images: { page: number; buffer: Buffer }[] }> {
  const data = new Uint8Array(await readFile(file));
  const doc = await getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;
  const raw: { page: number; x: number; y: number; text: string; font: string }[] = [];
  const images: { page: number; buffer: Buffer }[] = [];

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    let text = '';
    let x = 0;
    let y = 0;
    let font = '';
    const flush = (): void => {
      if (text.trim().length > 0) {
        raw.push({ page: pageNumber, x, y, text, font });
      }
      text = '';
      font = '';
    };
    for (const item of content.items) {
      if (!('str' in item)) {
        continue;
      }
      if (text.trim().length === 0 && item.str.trim().length > 0) {
        x = item.transform[4] as number;
        y = item.transform[5] as number;
        font = item.fontName;
      }
      text += item.str;
      if (item.hasEOL) {
        flush();
      }
    }
    flush();

    const operators = await page.getOperatorList();
    for (let index = 0; index < operators.fnArray.length; index += 1) {
      if (operators.fnArray[index] !== OPS.paintImageXObject) {
        continue;
      }
      const args = operators.argsArray[index] as unknown[];
      const name = args[0] as string;
      const image = await new Promise<{ width: number; height: number; data: Uint8ClampedArray }>((resolve) => {
        page.objs.get(name, resolve);
      });
      const channels = Math.round(image.data.length / (image.width * image.height));
      const bytes = Buffer.from(image.data.buffer, image.data.byteOffset, image.data.length);
      const png = await sharp(bytes, { raw: { width: image.width, height: image.height, channels: channels as 1 | 2 | 3 | 4 } })
        .flatten({ background: '#ffffff' })
        .png()
        .toBuffer();
      images.push({ page: pageNumber, buffer: png });
    }
  }

  const boldFonts = new Set(raw.filter((line) => ['Overview', 'Key Features', 'Benefits'].includes(line.text.trim())).map((line) => line.font));
  const lines = raw.map<Line>((line) => {
    const trimmed = line.text.replace(/\u00a0/g, ' ').trim();
    const bullet = trimmed.startsWith('•');
    return { page: line.page, x: line.x, y: line.y, text: clean(bullet ? trimmed.slice(1) : trimmed), bold: boldFonts.has(line.font), bullet };
  });
  return { lines, images };
}

function indexOfLine(lines: Line[], pattern: RegExp): number {
  const index = lines.findIndex((line) => pattern.test(line.text));
  if (index === -1) {
    throw new Error(`The PDF no longer contains a line matching ${String(pattern)}. Check the file against scripts/import-pdf.ts.`);
  }
  return index;
}

/** A wrapped line continues the paragraph above when the vertical gap is one line, or across a page break when no sentence just ended. */
function continuesParagraph(previous: { page: number; y: number; text: string }, line: Line): boolean {
  if (previous.page === line.page) {
    return previous.y - line.y < 21;
  }
  return !/[.:!?]$/.test(previous.text);
}

/** Merges wrapped lines into paragraphs. A bullet keeps wrapped continuation lines (indented) on the same item. */
function toBlocks(lines: Line[]): Block[] {
  const blocks: (Block & { page: number; y: number })[] = [];
  for (const line of lines) {
    const previous = blocks[blocks.length - 1];
    if (line.bullet) {
      blocks.push({ kind: 'li', text: line.text, page: line.page, y: line.y });
    } else if (previous?.kind === 'li' && line.x >= 100) {
      previous.text = clean(`${previous.text} ${line.text}`);
      previous.page = line.page;
      previous.y = line.y;
    } else if (previous?.kind === 'p' && line.x < 100 && !line.bold && continuesParagraph(previous, line)) {
      previous.text = clean(`${previous.text} ${line.text}`);
      previous.page = line.page;
      previous.y = line.y;
    } else {
      blocks.push({ kind: 'p', text: line.text, page: line.page, y: line.y });
    }
  }
  return blocks.map(({ kind, text }) => ({ kind, text }));
}

function parseAbout(lines: Line[]): string[] {
  const start = indexOfLine(lines, /^1-\s*ABOUT US/);
  const end = indexOfLine(lines, /^2-\s*INDUSTRIES/);
  return toBlocks(lines.slice(start + 1, end).map((line) => ({ ...line, bold: false }))).map((block) => block.text);
}

function parseIndustries(lines: Line[]): Industry[] {
  const start = indexOfLine(lines, /^2-\s*INDUSTRIES/);
  const end = indexOfLine(lines, /^3-\s*PRODUCTS/);
  const industries: Industry[] = [];
  let current: Industry | null = null;
  let previousText = '';
  for (const line of lines.slice(start + 1, end)) {
    if (line.text === 'Applications:') {
      current = { name: previousText, applications: [] };
      industries.push(current);
    } else if (line.bullet && current) {
      current.applications.push(line.text);
    } else if (current && !line.bullet && line.x >= 100 && current.applications.length > 0) {
      const last = current.applications.length - 1;
      current.applications[last] = clean(`${current.applications[last] ?? ''} ${line.text}`);
    } else {
      previousText = line.text;
    }
  }
  return industries.filter((industry) => industry.name.length > 0 && industry.applications.length > 0);
}

function parseFamilies(lines: Line[]): Family[] {
  const start = indexOfLine(lines, /^3-\s*PRODUCTS/);
  const end = indexOfLine(lines, /^4-\s*SERVICES/);
  const body = lines.slice(start + 1, end);
  const families: Family[] = [];
  let family: Family | null = null;
  let section: Section | null = null;
  let pending: Line[] = [];

  const closeSection = (): void => {
    if (section && !section.subtypes.length) {
      section.blocks = toBlocks(pending);
    }
    pending = [];
  };

  for (let index = 0; index < body.length; index += 1) {
    const line = body[index];
    if (!line) {
      continue;
    }
    const next = body[index + 1];
    if (line.bold && !line.bullet && next?.text === 'Overview') {
      closeSection();
      family = { title: line.text, page: line.page, sections: [] };
      families.push(family);
      section = null;
      continue;
    }
    if (!family) {
      continue;
    }
    const isHeading = line.bold && !line.bullet && (KNOWN_HEADINGS.test(line.text) || SUBTYPE_HEADING.test(line.text));
    if (isHeading) {
      closeSection();
      section = { heading: line.text, blocks: [], subtypes: [] };
      family.sections.push(section);
      continue;
    }
    if (!section) {
      continue;
    }
    if (SUBTYPE_HEADING.test(section.heading) && !KNOWN_HEADINGS.test(section.heading)) {
      if (line.bold && !line.bullet) {
        section.subtypes.push({ title: line.text, text: '' });
      } else {
        const subtype = section.subtypes[section.subtypes.length - 1];
        if (subtype) {
          subtype.text = clean(`${subtype.text} ${line.text}`);
        }
      }
      continue;
    }
    pending.push(line);
  }
  closeSection();
  return families.map((item) => ({ ...item, sections: item.sections.filter((entry) => entry.heading !== 'Contact Us') }));
}

function blocksToHtml(blocks: Block[]): string {
  const parts: string[] = [];
  let list: string[] = [];
  const flush = (): void => {
    if (list.length > 0) {
      parts.push(`<ul>${list.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`);
      list = [];
    }
  };
  for (const block of blocks) {
    if (block.kind === 'li') {
      list.push(block.text);
    } else {
      flush();
      parts.push(`<p>${escapeHtml(block.text)}</p>`);
    }
  }
  flush();
  return parts.join('\n');
}

function familyHtml(family: Family): string {
  return family.sections
    .map((section) => {
      const heading = `<h2>${escapeHtml(section.heading)}</h2>`;
      if (section.subtypes.length > 0) {
        return `${heading}\n${section.subtypes.map((subtype) => `<h3>${escapeHtml(subtype.title)}</h3>\n<p>${escapeHtml(subtype.text)}</p>`).join('\n')}`;
      }
      return `${heading}\n${blocksToHtml(section.blocks)}`;
    })
    .join('\n');
}

function firstParagraph(family: Family): string {
  const overview = family.sections.find((section) => section.heading === 'Overview');
  return overview?.blocks.find((block) => block.kind === 'p')?.text ?? '';
}

/** Photos on white studio backgrounds are padded to 4:3 with white so every category tile crops the same way. */
async function toCardSource(buffer: Buffer): Promise<Buffer> {
  const image = sharp(buffer);
  const { width = 0, height = 0 } = await image.metadata();
  const { data } = await image.clone().resize(1, 1, { fit: 'cover', position: 'northwest' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cornerIsWhite = (data[0] ?? 0) > 240 && (data[1] ?? 0) > 240 && (data[2] ?? 0) > 240;
  if (!cornerIsWhite || width === 0 || height === 0) {
    return image.jpeg({ quality: 92 }).toBuffer();
  }
  const targetWidth = Math.max(width, Math.round((height * 4) / 3));
  const targetHeight = Math.max(height, Math.round((width * 3) / 4));
  return image
    .resize({ width: targetWidth, height: targetHeight, fit: 'contain', background: '#ffffff' })
    .jpeg({ quality: 92 })
    .toBuffer();
}

async function saveImage(buffer: Buffer, name: string, folder: string, preset: 'card' | 'hero'): Promise<string> {
  const saved = await mediaService.saveImage({ originalname: `${name}.jpg`, mimetype: 'image/jpeg', size: buffer.length, buffer }, folder, preset);
  return saved.url;
}

async function findSourceImage(name: string): Promise<Buffer | null> {
  if (!existsSync(SOURCE_IMAGES)) {
    return null;
  }
  const match = (await readdir(SOURCE_IMAGES)).find((file) => path.parse(file).name === name && /\.(png|jpe?g|webp)$/i.test(file));
  return match ? readFile(path.join(SOURCE_IMAGES, match)) : null;
}

function resolveUrl(value: string, pagesByKey: Map<string, Page>): string {
  if (!value.startsWith('page:')) {
    return value;
  }
  const page = pagesByKey.get(value.slice('page:'.length));
  if (!page) {
    throw new Error(`Seed link ${value} points to a page that was not created.`);
  }
  return pageUrl(page, [...pagesByKey.values()]);
}

function pageUrl(page: Page, all: Page[]): string {
  const parent = page.parentId === null ? null : all.find((item) => item.id === page.parentId);
  return `${parent ? pageUrl(parent, all) : ''}/${page.slug}`;
}

function buildMenu(id: 'main' | 'footer', name: string, description: string, entries: { title: string; url: string }[], pagesByKey: Map<string, Page>): Menu {
  const items: MenuItem[] = entries.map((entry, index) => {
    const page = entry.url.startsWith('page:') ? pagesByKey.get(entry.url.slice('page:'.length)) : undefined;
    if (entry.url.startsWith('page:') && !page) {
      throw new Error(`Menu link ${entry.url} points to a page that was not created.`);
    }
    return {
      id: `item-${slugify(entry.title)}`,
      title: entry.title,
      url: page ? resolveUrl(entry.url, pagesByKey) : entry.url,
      pageId: page?.id ?? null,
      sort: (index + 1) * 10,
      active: true,
      children: []
    };
  });
  return { id, name, description, items };
}

async function writeData(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function writeFavicon(): Promise<string> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="72" fill="#0a1d37"/>
  <path d="M96 392V120h176c60 0 100 34 100 84 0 40-24 68-62 78l76 110h-92l-62-98h-52v98zm82-166h84c20 0 32-8 32-22s-12-22-32-22h-84z" fill="#ffffff"/>
  <rect x="96" y="408" width="320" height="22" rx="4" fill="#fe5e1e"/>
</svg>`;
  const png = await sharp(Buffer.from(svg)).resize(512, 512).png({ compressionLevel: 9 }).toBuffer();
  const target = path.join(PATHS.uploads, 'site', 'favicon.png');
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, png);
  return '/uploads/site/favicon.png';
}

async function main(): Promise<void> {
  const config = await loadTransformConfig();
  if (!config.contentPdf) {
    throw new Error('transform.config.json has no contentPdf.');
  }
  if (existsSync(DATA_FILES.pages) && !FORCE) {
    throw new Error('data/pages.json already exists. Run "npm run import:pdf -- --force" to replace the imported content (users and inquiries are kept).');
  }
  const seed: Seed = seedSchema.parse(JSON.parse(await readFile(resolveFromSite(config.contentSeed), 'utf8')));
  const { lines, images } = await readPdf(resolveFromSite(config.contentPdf));

  const about = parseAbout(lines);
  const industries = parseIndustries(lines);
  const families = parseFamilies(lines);
  if (about.length < 2 || industries.length === 0 || families.length === 0) {
    throw new Error(`The PDF could not be read as expected (about ${about.length}, industries ${industries.length}, families ${families.length}).`);
  }
  console.info(`PDF read: ${about.length} about paragraphs, ${industries.length} industries, ${families.length} product families, ${images.length} photos.`);

  if (FORCE) {
    for (const folder of ['catalog/categories', 'home']) {
      for (const file of await mediaRepository.listImages(folder, 1000)) {
        await mediaRepository.remove(file.url);
      }
    }
  }

  const now = new Date().toISOString();
  const pages: Page[] = [];
  const pagesByKey = new Map<string, Page>();
  const addPage = (input: Pick<Page, 'key' | 'parentId' | 'title' | 'summary' | 'content' | 'kind' | 'icon'> & { slug?: string }): Page => {
    const page: Page = {
      id: pages.length + 1,
      key: input.key,
      parentId: input.parentId,
      slug: input.slug ?? input.key,
      title: input.title,
      header: '',
      summary: input.summary,
      content: input.content,
      status: 'published',
      kind: input.kind,
      sort: (pages.filter((item) => item.parentId === input.parentId).length + 1) * 10,
      icon: input.icon,
      heroImage: '',
      heroVideo: '',
      brochureUrl: '',
      seo: { title: '', description: '', keywords: '' },
      createdAt: now,
      updatedAt: now
    };
    pages.push(page);
    pagesByKey.set(page.key, page);
    return page;
  };

  const pageSeed = (key: string): Seed['pages'][string] => {
    const entry = seed.pages[key];
    if (!entry) {
      throw new Error(`content/seed.json has no pages.${key}.`);
    }
    return entry;
  };

  const aboutSeed = pageSeed('about-us');
  addPage({
    key: 'about-us',
    parentId: null,
    title: aboutSeed.title,
    summary: aboutSeed.summary,
    content: about.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n'),
    kind: 'page',
    icon: aboutSeed.icon
  });

  const industriesSeed = pageSeed('industries');
  const industriesPage = addPage({ key: 'industries', parentId: null, title: industriesSeed.title, summary: industriesSeed.summary, content: '', kind: 'section', icon: industriesSeed.icon });
  for (const industry of industries) {
    const slug = slugify(industry.name);
    const shown = industry.applications.slice(0, 3).join(', ');
    addPage({
      key: slug,
      parentId: industriesPage.id,
      title: industry.name,
      summary: `Applications: ${shown} and more.`,
      content: `<h2>Applications</h2>\n<ul>${industry.applications.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`,
      kind: 'page',
      icon: seed.industryIcons[slug] ?? 'factory'
    });
  }

  const contactSeed = pageSeed('contact-us');
  addPage({ key: config.pages.contactPageKey, parentId: null, title: contactSeed.title, summary: contactSeed.summary, content: '', kind: 'contact', icon: contactSeed.icon });
  const quoteSeed = pageSeed('get-a-quote');
  addPage({ key: config.pages.quotePageKey, parentId: null, title: quoteSeed.title, summary: quoteSeed.summary, content: '', kind: 'quote', icon: quoteSeed.icon });

  const categories: Category[] = [];
  const products: Product[] = [];
  for (const [familyIndex, family] of families.entries()) {
    const slug = slugify(family.title);
    const nextPage = families[familyIndex + 1]?.page ?? Number.POSITIVE_INFINITY;
    const photo = images.find((image) => image.page >= family.page && image.page < nextPage) ?? null;
    const generated = await findSourceImage(slug);
    const source = generated ?? (photo ? photo.buffer : null);
    const image = source ? await saveImage(await toCardSource(source), slug, 'catalog/categories', 'card') : '';
    if (!image) {
      console.warn(`  no photo for ${family.title}: add content/source-images/${slug}.png and run again.`);
    }
    const summary = firstParagraph(family);
    const category: Category = {
      id: categories.length + 1,
      slug,
      name: family.title,
      summary: summary.length > 600 ? `${summary.slice(0, 597).trimEnd()}...` : summary,
      description: familyHtml(family),
      image,
      icon: seed.categoryIcons[slug] ?? 'category',
      status: 'published',
      sort: (categories.length + 1) * 10,
      seo: { title: '', description: '', keywords: '' },
      createdAt: now,
      updatedAt: now
    };
    categories.push(category);

    const subtypes = family.sections.flatMap((section) => section.subtypes);
    const entries = subtypes.length > 0 ? subtypes : [{ title: family.title, text: summary }];
    for (const entry of entries) {
      const productSlug = slugify(entry.title);
      products.push({
        id: products.length + 1,
        slug: products.some((item) => item.categoryId === category.id && item.slug === productSlug) ? `${productSlug}-${products.length + 1}` : productSlug,
        categoryId: category.id,
        brandId: null,
        name: entry.title,
        model: '',
        tagline: '',
        summary: entry.text.length > 1000 ? `${entry.text.slice(0, 997).trimEnd()}...` : entry.text,
        specs: [],
        description: `<p>${escapeHtml(entry.text)}</p>`,
        images: [],
        featured: false,
        status: 'published',
        sort: (products.filter((item) => item.categoryId === category.id).length + 1) * 10,
        seo: { title: '', description: '', keywords: '' },
        createdAt: now,
        updatedAt: now
      });
    }
  }

  const heroBuffer = await findSourceImage(path.parse(seed.home.hero.sourceImage).name);
  const heroImage = heroBuffer ? await saveImage(heroBuffer, 'home-hero', 'home', 'hero') : '';
  if (!heroImage) {
    console.warn(`  no hero photo: add content/source-images/${seed.home.hero.sourceImage} and run again.`);
  }

  const emptyLink = { label: '', url: '' };
  const home: Home = homeSchema.parse({
    hero: {
      enabled: true,
      slides: [
        {
          title: seed.home.hero.title,
          text: seed.home.hero.text,
          image: heroImage,
          video: '',
          zoom: 'none',
          primaryCta: { label: seed.home.hero.primary.label, url: resolveUrl(seed.home.hero.primary.url, pagesByKey) },
          secondaryCta: { label: seed.home.hero.secondary.label, url: resolveUrl(seed.home.hero.secondary.url, pagesByKey) }
        }
      ]
    },
    about: {
      enabled: true,
      title: seed.home.about.title,
      lead: about[0] ?? '',
      text: about[1] ?? '',
      image: '',
      statValue: String(industries.length),
      statLabel: seed.home.about.statLabel,
      cta: { label: seed.home.about.cta.label, url: resolveUrl(seed.home.about.cta.url, pagesByKey) }
    },
    whyUs: { enabled: true, title: seed.home.whyUs.title, intro: seed.home.whyUs.intro, image: '', items: seed.home.whyUs.items },
    industries: { enabled: true, title: seed.home.industries.title, intro: seed.home.industries.intro },
    categories: { enabled: true, title: seed.home.categories.title, intro: seed.home.categories.intro, categoryIds: [] },
    featuredProducts: { enabled: false, title: 'Featured solutions', intro: '', limit: 6, cta: emptyLink },
    contact: { enabled: true, title: seed.home.contact.title, intro: seed.home.contact.intro },
    updatedAt: now
  });

  const favicon = await writeFavicon();
  const settings = settingsSchema.parse({
    siteName: config.siteName,
    logo: '',
    favicon,
    ...seed.settings,
    updatedAt: now
  });

  const menus = menusFileSchema.parse([
    buildMenu('main', 'Main navigation', 'The single header menu.', seed.menus.main, pagesByKey),
    buildMenu('footer', 'Footer links', 'Quick links listed in the footer.', seed.menus.footer, pagesByKey)
  ]);

  await writeData(DATA_FILES.pages, pagesFileSchema.parse(pages));
  await writeData(DATA_FILES.pageImages, pageImagesFileSchema.parse([]));
  await writeData(DATA_FILES.menus, menus);
  await writeData(DATA_FILES.home, home);
  await writeData(DATA_FILES.offices, officesFileSchema.parse([]));
  await writeData(DATA_FILES.settings, settings);
  await writeData(DATA_FILES.categories, categoriesFileSchema.parse(categories));
  await writeData(DATA_FILES.brands, brandsFileSchema.parse([]));
  await writeData(DATA_FILES.products, productsFileSchema.parse(products));
  await writeData(DATA_FILES.redirects, redirectsFileSchema.parse([]));

  console.info(`Imported ${pages.length} pages, ${categories.length} categories, ${products.length} products.`);
  for (const category of categories) {
    console.info(`  ${category.name}: ${products.filter((item) => item.categoryId === category.id).map((item) => item.name).join(' | ')}`);
  }
  const report = await imageProcessingService.report();
  console.info(`Images converted with sharp ${report.sharp} (${report.backend}).`);
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

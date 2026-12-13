import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import { pageSchema } from '../src/domain/models.js';
import { pageFormSchema } from '../src/schemas/adminSchemas.js';
import { documentPath } from '../src/schemas/formHelpers.js';
import { resolveBrochureUrl } from '../src/services/pagesService.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const headerPartial = readFileSync(path.join(root, 'views', 'partials', 'page-header.ejs'), 'utf8');

function samplePage(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    key: 'about-us',
    parentId: null,
    slug: 'about-us',
    title: 'About us',
    header: 'About us',
    summary: 'A summary',
    content: '<p>Body</p>',
    status: 'published',
    kind: 'page',
    sort: 10,
    icon: 'info',
    heroImage: '',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
    ...overrides
  };
}

function renderHeader(locals: {
  title: string;
  lead?: string;
  image?: string;
  brochureUrl?: string;
}): string {
  return ejs.render(
    headerPartial,
    {
      title: locals.title,
      lead: locals.lead ?? '',
      image: locals.image ?? '',
      brochureUrl: locals.brochureUrl ?? '',
      breadcrumbs: [{ title: 'Home', url: '/' }, { title: locals.title, url: '/about-us' }]
    },
    {
      filename: path.join(root, 'views', 'partials', 'page-header.ejs'),
      views: [path.join(root, 'views', 'partials')]
    }
  );
}

describe('page brochure schema', () => {
  it('defaults missing brochureUrl to empty on stored pages', () => {
    const parsed = pageSchema.parse(samplePage());
    assert.equal(parsed.brochureUrl, '');
  });

  it('keeps an uploaded brochure path on stored pages', () => {
    const parsed = pageSchema.parse(samplePage({ brochureUrl: '/uploads/pages/2026/01/brochure.pdf' }));
    assert.equal(parsed.brochureUrl, '/uploads/pages/2026/01/brochure.pdf');
  });

  it('accepts an uploaded document path on the page form', () => {
    const parsed = pageFormSchema.parse({
      title: 'About us',
      kind: 'page',
      brochureUrl: '/uploads/pages/2026/01/company-brochure.pdf'
    });
    assert.equal(parsed.brochureUrl, '/uploads/pages/2026/01/company-brochure.pdf');
    assert.equal(parsed.removeBrochure, false);
  });

  it('rejects non-upload brochure paths', () => {
    const result = documentPath.safeParse('https://example.com/brochure.pdf');
    assert.equal(result.success, false);
  });

  it('parses the remove brochure checkbox', () => {
    const parsed = pageFormSchema.parse({
      title: 'About us',
      kind: 'page',
      brochureUrl: '/uploads/pages/2026/01/brochure.pdf',
      removeBrochure: '1'
    });
    assert.equal(parsed.removeBrochure, true);
  });
});

describe('resolveBrochureUrl', () => {
  it('keeps the existing brochure when nothing changes', () => {
    const result = resolveBrochureUrl({
      existing: '/uploads/pages/2026/01/old.pdf',
      input: '/uploads/pages/2026/01/old.pdf',
      remove: false,
      uploaded: null
    });
    assert.deepEqual(result, { brochureUrl: '/uploads/pages/2026/01/old.pdf', previousToRemove: null });
  });

  it('replaces an owned brochure and marks the previous file for deletion', () => {
    const result = resolveBrochureUrl({
      existing: '/uploads/pages/2026/01/old.pdf',
      input: '/uploads/pages/2026/01/old.pdf',
      remove: false,
      uploaded: '/uploads/pages/2026/01/new.pdf'
    });
    assert.deepEqual(result, {
      brochureUrl: '/uploads/pages/2026/01/new.pdf',
      previousToRemove: '/uploads/pages/2026/01/old.pdf'
    });
  });

  it('removes the brochure and marks an owned file for deletion', () => {
    const result = resolveBrochureUrl({
      existing: '/uploads/pages/2026/01/old.pdf',
      input: '/uploads/pages/2026/01/old.pdf',
      remove: true,
      uploaded: null
    });
    assert.deepEqual(result, { brochureUrl: '', previousToRemove: '/uploads/pages/2026/01/old.pdf' });
  });

  it('leaves legacy and site files alone when replaced', () => {
    const legacy = resolveBrochureUrl({
      existing: '/uploads/legacy/brochure.pdf',
      input: '/uploads/legacy/brochure.pdf',
      remove: false,
      uploaded: '/uploads/pages/2026/01/new.pdf'
    });
    assert.deepEqual(legacy, { brochureUrl: '/uploads/pages/2026/01/new.pdf', previousToRemove: null });

    const site = resolveBrochureUrl({
      existing: '/uploads/site/brochure.pdf',
      input: '/uploads/site/brochure.pdf',
      remove: true,
      uploaded: null
    });
    assert.deepEqual(site, { brochureUrl: '', previousToRemove: null });
  });
});

describe('page header brochure button', () => {
  it('renders the download button only when a brochure is set', () => {
    const withFile = renderHeader({
      title: 'About us',
      lead: 'Summary',
      brochureUrl: '/uploads/pages/2026/01/brochure.pdf'
    });
    assert.match(withFile, /page-hero__brochure/);
    assert.match(withFile, /Download Brochure/);
    assert.match(withFile, /href="\/uploads\/pages\/2026\/01\/brochure\.pdf"/);
    assert.match(withFile, /download/);
    assert.match(withFile, /btn--primary/);

    const withMedia = renderHeader({
      title: 'About us',
      lead: 'Summary',
      image: '/uploads/pages/hero.webp',
      brochureUrl: '/uploads/pages/2026/01/brochure.pdf'
    });
    assert.match(withMedia, /btn--outline-light/);

    const withoutFile = renderHeader({
      title: 'About us',
      lead: 'Summary',
      brochureUrl: ''
    });
    assert.doesNotMatch(withoutFile, /page-hero__brochure/);
    assert.doesNotMatch(withoutFile, /Download Brochure/);
  });
});

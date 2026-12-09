import type { LocalizedString, Page, PageImage } from '../domain/models.js';
import { emptyLocalized } from '../domain/models.js';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/httpError.js';
import { mediaRepository } from '../repositories/mediaRepository.js';
import { pageImagesRepository } from '../repositories/pageImagesRepository.js';
import { pagesRepository } from '../repositories/pagesRepository.js';
import type { PageFormInput } from '../schemas/adminSchemas.js';
import { sanitizeRichText, slugify } from './sanitizeService.js';

export interface PageNode extends Page {
  url: string;
  depth: number;
  children: PageNode[];
  ancestors: { id: number; title: LocalizedString; url: string }[];
}

export interface UploadedImage {
  url: string;
  width: number | null;
  height: number | null;
}

export interface UploadedVideo {
  url: string;
}

export interface PageUploads {
  hero: UploadedImage | null;
  heroVideo: UploadedVideo | null;
  gallery: UploadedImage[];
}

const ROUTABLE_KINDS = new Set<Page['kind']>(['page', 'section', 'contact', 'project']);

function bySort(a: Page, b: Page): number {
  return a.sort - b.sort || a.id - b.id;
}

function buildTree(pages: Page[]): { roots: PageNode[]; byId: Map<number, PageNode> } {
  const byId = new Map<number, PageNode>();
  for (const page of pages) {
    byId.set(page.id, { ...page, url: '', depth: 0, children: [], ancestors: [] });
  }
  const roots: PageNode[] = [];
  for (const page of [...pages].sort(bySort)) {
    const node = byId.get(page.id);
    if (!node) continue;
    const parent = page.parentId === null ? undefined : byId.get(page.parentId);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const assign = (nodes: PageNode[], prefix: string, depth: number, ancestors: PageNode['ancestors']): void => {
    for (const node of nodes) {
      node.url = `${prefix}/${node.slug}`;
      node.depth = depth;
      node.ancestors = ancestors;
      assign(node.children, node.url, depth + 1, [...ancestors, { id: node.id, title: node.title, url: node.url }]);
    }
  };
  assign(roots, '', 0, []);
  return { roots, byId };
}

function flatten(nodes: PageNode[]): PageNode[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children)]);
}

function filterPublished(nodes: PageNode[]): PageNode[] {
  return nodes
    .filter((node) => node.status === 'published' && ROUTABLE_KINDS.has(node.kind))
    .map((node) => ({ ...node, children: filterPublished(node.children) }));
}

export class PagesService {
  public async getTree(): Promise<PageNode[]> {
    return buildTree(await pagesRepository.findAll()).roots;
  }

  public async getFlatList(): Promise<PageNode[]> {
    return flatten(await this.getTree());
  }

  public async getPublishedTree(): Promise<PageNode[]> {
    return filterPublished(await this.getTree());
  }

  public async findPublishedByPath(requestPath: string): Promise<PageNode | null> {
    const normalized = `/${requestPath
      .split('/')
      .filter(Boolean)
      .map((part) => part.toLowerCase())
      .join('/')}`;
    return flatten(await this.getPublishedTree()).find((node) => node.url === normalized) ?? null;
  }

  public async findPublishedByKey(key: string): Promise<PageNode | null> {
    return flatten(await this.getPublishedTree()).find((node) => node.key === key) ?? null;
  }

  public async getPageImages(pageId: number): Promise<PageImage[]> {
    return pageImagesRepository.findByPage(pageId);
  }

  public async getById(id: number): Promise<PageNode> {
    const { byId } = buildTree(await pagesRepository.findAll());
    const node = byId.get(id);
    if (!node) throw new NotFoundError('Page not found.');
    return node;
  }

  public async getImageCounts(): Promise<Map<number, number>> {
    return pageImagesRepository.countByPage();
  }

  public async create(input: PageFormInput, uploads: PageUploads): Promise<PageNode> {
    const pages = await pagesRepository.findAll();
    const slug = input.slug || slugify(input.title.en || input.title.ar);
    if (!slug) {
      throw new BadRequestError('Please correct the highlighted fields.', { slug: 'Enter a slug using letters or numbers' });
    }
    this.assertParent(pages, input.parentId, null);
    this.assertUniqueSlug(pages, slug, input.parentId, null);
    const key = this.uniqueKey(pages, slug);
    const now = new Date().toISOString();
    const created = await pagesRepository.insert({
      key,
      parentId: input.parentId,
      slug,
      title: input.title,
      header: input.header,
      summary: input.summary,
      content: { en: sanitizeRichText(input.content.en), ar: sanitizeRichText(input.content.ar) },
      status: input.published ? 'published' : 'draft',
      kind: input.kind,
      sort: input.sort,
      icon: input.icon,
      heroImage: uploads.hero?.url ?? input.heroImage,
      heroVideo: uploads.heroVideo?.url ?? input.heroVideo,
      seo: { title: input.seoTitle, description: input.seoDescription, keywords: input.seoKeywords },
      createdAt: now,
      updatedAt: now
    });
    await this.addGallery(created.id, uploads.gallery, 0);
    return this.getById(created.id);
  }

  public async update(id: number, input: PageFormInput, uploads: PageUploads): Promise<PageNode> {
    const pages = await pagesRepository.findAll();
    const existing = pages.find((page) => page.id === id);
    if (!existing) throw new NotFoundError('Page not found.');
    const slug = input.slug || existing.slug;
    this.assertParent(pages, input.parentId, id);
    this.assertUniqueSlug(pages, slug, input.parentId, id);

    let heroImage = input.removeHeroImage ? '' : input.heroImage || existing.heroImage;
    if (uploads.hero) heroImage = uploads.hero.url;
    if (existing.heroImage && existing.heroImage !== heroImage && this.isOwnedUpload(existing.heroImage)) {
      await mediaRepository.remove(existing.heroImage);
    }
    let heroVideo = input.removeHeroVideo ? '' : input.heroVideo || existing.heroVideo;
    if (uploads.heroVideo) heroVideo = uploads.heroVideo.url;
    if (existing.heroVideo && existing.heroVideo !== heroVideo && this.isOwnedUpload(existing.heroVideo)) {
      await mediaRepository.remove(existing.heroVideo);
    }

    await pagesRepository.replace({
      ...existing,
      parentId: input.parentId,
      slug,
      title: input.title,
      header: input.header,
      summary: input.summary,
      content: { en: sanitizeRichText(input.content.en), ar: sanitizeRichText(input.content.ar) },
      status: input.published ? 'published' : 'draft',
      kind: input.kind,
      sort: input.sort,
      icon: input.icon,
      heroImage,
      heroVideo,
      seo: { title: input.seoTitle, description: input.seoDescription, keywords: input.seoKeywords },
      updatedAt: new Date().toISOString()
    });

    const current = await pageImagesRepository.findByPage(id);
    const currentIds = new Set(current.map((image) => image.id));
    const rows = input.gallery.filter((row) => currentIds.has(row.id));
    for (const row of rows.filter((item) => item.remove)) {
      const removed = await pageImagesRepository.remove(row.id);
      if (removed && this.isOwnedUpload(removed.src)) await mediaRepository.remove(removed.src);
    }
    await pageImagesRepository.updateCaptionsAndSort(
      id,
      rows.filter((row) => !row.remove).map((row) => ({ id: row.id, caption: row.caption, sort: row.sort }))
    );
    const maxSort = current.reduce((max, image) => Math.max(max, image.sort), 0);
    await this.addGallery(id, uploads.gallery, maxSort);
    return this.getById(id);
  }

  public async delete(id: number): Promise<void> {
    const pages = await pagesRepository.findAll();
    const target = pages.find((page) => page.id === id);
    if (!target) throw new NotFoundError('Page not found.');
    if (pages.some((page) => page.parentId === id)) {
      throw new ConflictError('Move or delete the child pages first.');
    }
    const removedImages = await pageImagesRepository.removeByPage(id);
    for (const image of removedImages) {
      if (this.isOwnedUpload(image.src)) await mediaRepository.remove(image.src);
    }
    if (target.heroImage && this.isOwnedUpload(target.heroImage)) await mediaRepository.remove(target.heroImage);
    if (target.heroVideo && this.isOwnedUpload(target.heroVideo)) await mediaRepository.remove(target.heroVideo);
    await pagesRepository.remove(id);
  }

  public async isSlugAvailable(slug: string, parentId: number | null, excludeId: number | null): Promise<boolean> {
    const pages = await pagesRepository.findAll();
    return !pages.some((page) => page.slug === slug && page.parentId === parentId && page.id !== excludeId);
  }

  private async addGallery(pageId: number, gallery: UploadedImage[], startSort: number): Promise<void> {
    if (gallery.length === 0) return;
    const now = new Date().toISOString();
    await pageImagesRepository.insertMany(
      gallery.map((image, index) => ({
        pageId,
        sort: startSort + (index + 1) * 10,
        caption: emptyLocalized(),
        src: image.url,
        width: image.width,
        height: image.height,
        createdAt: now
      }))
    );
  }

  private isOwnedUpload(url: string): boolean {
    return url.startsWith('/uploads/') && !url.startsWith('/uploads/legacy/') && !url.startsWith('/uploads/site/');
  }

  private assertParent(pages: Page[], parentId: number | null, selfId: number | null): void {
    if (parentId === null) return;
    const byId = new Map(pages.map((page) => [page.id, page]));
    if (!byId.has(parentId)) {
      throw new BadRequestError('Please correct the highlighted fields.', { parentId: 'The parent page does not exist' });
    }
    let cursor: number | null = parentId;
    const seen = new Set<number>();
    while (cursor !== null) {
      if (cursor === selfId || seen.has(cursor)) {
        throw new BadRequestError('Please correct the highlighted fields.', { parentId: 'A page cannot be placed under itself' });
      }
      seen.add(cursor);
      cursor = byId.get(cursor)?.parentId ?? null;
    }
  }

  private assertUniqueSlug(pages: Page[], slug: string, parentId: number | null, selfId: number | null): void {
    if (pages.some((page) => page.slug === slug && page.parentId === parentId && page.id !== selfId)) {
      throw new ConflictError('Please correct the highlighted fields.', { slug: 'Another page under the same parent uses this slug' });
    }
  }

  private uniqueKey(pages: Page[], slug: string): string {
    const keys = new Set(pages.map((page) => page.key));
    if (!keys.has(slug)) return slug;
    let counter = 2;
    while (keys.has(`${slug}-${counter}`)) counter += 1;
    return `${slug}-${counter}`;
  }
}

export const pagesService = new PagesService();

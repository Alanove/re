import { DATA_FILES } from '../config/paths.js';
import { defaultPageImages } from '../domain/defaults.js';
import { pageImagesFileSchema, type LocalizedString, type PageImage } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class PageImagesRepository {
  private readonly store = new JsonFileStore<PageImage[]>(DATA_FILES.pageImages, pageImagesFileSchema, defaultPageImages);

  public async findByPage(pageId: number): Promise<PageImage[]> {
    const images = await this.store.read();
    return images.filter((image) => image.pageId === pageId).sort((a, b) => a.sort - b.sort || a.id - b.id);
  }

  public async findAll(): Promise<PageImage[]> {
    return this.store.read();
  }

  public async countByPage(): Promise<Map<number, number>> {
    const images = await this.store.read();
    const counts = new Map<number, number>();
    for (const image of images) {
      counts.set(image.pageId, (counts.get(image.pageId) ?? 0) + 1);
    }
    return counts;
  }

  public async insertMany(rows: Omit<PageImage, 'id'>[]): Promise<PageImage[]> {
    return this.store.update((all) => {
      let nextId = all.reduce((max, item) => Math.max(max, item.id), 0);
      const created = rows.map((row) => {
        nextId += 1;
        return { ...row, id: nextId };
      });
      return { next: [...all, ...created], result: created };
    });
  }

  public async updateCaptionsAndSort(
    pageId: number,
    rows: { id: number; caption: LocalizedString; sort: number }[]
  ): Promise<void> {
    await this.store.update((all) => {
      const byId = new Map(rows.map((row) => [row.id, row]));
      const next = all.map((image) => {
        if (image.pageId !== pageId) return image;
        const patch = byId.get(image.id);
        if (!patch) return image;
        return { ...image, caption: patch.caption, sort: patch.sort };
      });
      return { next, result: undefined };
    });
  }

  public async remove(id: number): Promise<PageImage | null> {
    return this.store.update((all) => {
      const found = all.find((image) => image.id === id) ?? null;
      return { next: all.filter((image) => image.id !== id), result: found };
    });
  }

  public async removeByPage(pageId: number): Promise<PageImage[]> {
    return this.store.update((all) => {
      const removed = all.filter((image) => image.pageId === pageId);
      return { next: all.filter((image) => image.pageId !== pageId), result: removed };
    });
  }
}

export const pageImagesRepository = new PageImagesRepository();

import type { z } from 'zod';
import type { FoodMenuCategory, FoodMenuItem, MenuPriceVariant } from '../domain/models.js';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/httpError.js';
import { foodMenuRepository, nextId, sortCategories, sortItems } from '../repositories/foodMenuRepository.js';
import { mediaRepository } from '../repositories/mediaRepository.js';
import type { foodMenuCategoryFormSchema, foodMenuItemFormSchema } from '../schemas/adminSchemas.js';
import type { UploadedImage } from './pagesService.js';

type CategoryInput = z.infer<typeof foodMenuCategoryFormSchema>;
type ItemInput = z.infer<typeof foodMenuItemFormSchema>;

export interface PublicMenuCategory extends FoodMenuCategory {
  items: FoodMenuItem[];
}

function isOwnedUpload(url: string): boolean {
  return (
    url.startsWith('/uploads/') &&
    !url.startsWith('/uploads/legacy/') &&
    !url.startsWith('/uploads/site/') &&
    !url.startsWith('/uploads/menu/categories/')
  );
}

function cleanVariants(variants: ItemInput['variants']): MenuPriceVariant[] {
  return variants
    .filter((variant) => variant.label || variant.labelEn || variant.price)
    .map((variant) => ({ label: variant.label, labelEn: variant.labelEn, price: variant.price }));
}

export class FoodMenuService {
  public async listCategories(): Promise<FoodMenuCategory[]> {
    return sortCategories((await foodMenuRepository.read()).categories);
  }

  public async listItems(categoryId?: number): Promise<FoodMenuItem[]> {
    const items = sortItems((await foodMenuRepository.read()).items);
    return categoryId === undefined ? items : items.filter((item) => item.categoryId === categoryId);
  }

  public async getPublished(): Promise<PublicMenuCategory[]> {
    const menu = await foodMenuRepository.read();
    const items = sortItems(menu.items).filter((item) => item.published);
    return sortCategories(menu.categories)
      .filter((category) => category.published)
      .map((category) => ({ ...category, items: items.filter((item) => item.categoryId === category.id) }))
      .filter((category) => category.items.length > 0);
  }

  public async getCategory(id: number): Promise<FoodMenuCategory> {
    const category = (await foodMenuRepository.read()).categories.find((entry) => entry.id === id);
    if (!category) {
      throw new NotFoundError('Menu category not found.');
    }
    return category;
  }

  public async getItem(id: number): Promise<FoodMenuItem> {
    const item = (await foodMenuRepository.read()).items.find((entry) => entry.id === id);
    if (!item) {
      throw new NotFoundError('Menu item not found.');
    }
    return item;
  }

  public async createCategory(input: CategoryInput, image: UploadedImage | null = null): Promise<FoodMenuCategory> {
    return foodMenuRepository.update((menu) => {
      if (menu.categories.some((category) => category.key === input.key)) {
        throw new ConflictError('A category with this key already exists.');
      }
      const now = new Date().toISOString();
      const created: FoodMenuCategory = {
        id: nextId(menu.categories),
        key: input.key,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        image: image?.url ?? input.image,
        imageWidth: image?.width ?? null,
        imageHeight: image?.height ?? null,
        published: input.published,
        sort: input.sort,
        createdAt: now,
        updatedAt: now
      };
      return { next: { ...menu, categories: [...menu.categories, created] }, result: created };
    });
  }

  public async updateCategory(id: number, input: CategoryInput, image: UploadedImage | null = null): Promise<FoodMenuCategory> {
    const existing = await this.getCategory(id);
    const saved = await foodMenuRepository.update((menu) => {
      if (menu.categories.some((category) => category.key === input.key && category.id !== id)) {
        throw new ConflictError('A category with this key already exists.');
      }
      const nextImage = image?.url ?? (input.removeImage ? '' : input.image || existing.image);
      const keptSize = nextImage === existing.image;
      const next: FoodMenuCategory = {
        ...existing,
        key: input.key,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        image: nextImage,
        imageWidth: image?.width ?? (keptSize ? existing.imageWidth : null),
        imageHeight: image?.height ?? (keptSize ? existing.imageHeight : null),
        published: input.published,
        sort: input.sort,
        updatedAt: new Date().toISOString()
      };
      return { next: { ...menu, categories: menu.categories.map((category) => (category.id === id ? next : category)) }, result: next };
    });
    if (existing.image && existing.image !== saved.image && isOwnedUpload(existing.image)) {
      await mediaRepository.remove(existing.image);
    }
    return saved;
  }

  public async deleteCategory(id: number): Promise<void> {
    const menu = await foodMenuRepository.read();
    const existing = menu.categories.find((category) => category.id === id);
    if (!existing) {
      throw new NotFoundError('Menu category not found.');
    }
    if (menu.items.some((item) => item.categoryId === id)) {
      throw new BadRequestError('Move or delete the dishes in this category first.');
    }
    await foodMenuRepository.save({ ...menu, categories: menu.categories.filter((category) => category.id !== id) });
    if (existing.image && isOwnedUpload(existing.image)) {
      await mediaRepository.remove(existing.image);
    }
  }

  public async createItem(input: ItemInput, image: UploadedImage | null): Promise<FoodMenuItem> {
    return foodMenuRepository.update((menu) => {
      if (!menu.categories.some((category) => category.id === input.categoryId)) {
        throw new BadRequestError('Please correct the highlighted fields.', { categoryId: 'Choose a menu category' });
      }
      const now = new Date().toISOString();
      const created: FoodMenuItem = {
        id: nextId(menu.items),
        categoryId: input.categoryId,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        descriptionAr: input.descriptionAr,
        descriptionEn: input.descriptionEn,
        price: input.price,
        variants: cleanVariants(input.variants),
        image: image?.url ?? input.image,
        imageWidth: image?.width ?? null,
        imageHeight: image?.height ?? null,
        published: input.published,
        sort: input.sort,
        createdAt: now,
        updatedAt: now
      };
      return { next: { ...menu, items: [...menu.items, created] }, result: created };
    });
  }

  public async updateItem(id: number, input: ItemInput, image: UploadedImage | null): Promise<FoodMenuItem> {
    const existing = await this.getItem(id);
    const saved = await foodMenuRepository.update((menu) => {
      if (!menu.categories.some((category) => category.id === input.categoryId)) {
        throw new BadRequestError('Please correct the highlighted fields.', { categoryId: 'Choose a menu category' });
      }
      const nextImage = image?.url ?? (input.removeImage ? '' : input.image || existing.image);
      const keptSize = nextImage === existing.image;
      const next: FoodMenuItem = {
        ...existing,
        categoryId: input.categoryId,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        descriptionAr: input.descriptionAr,
        descriptionEn: input.descriptionEn,
        price: input.price,
        variants: cleanVariants(input.variants),
        image: nextImage,
        imageWidth: image?.width ?? (keptSize ? existing.imageWidth : null),
        imageHeight: image?.height ?? (keptSize ? existing.imageHeight : null),
        published: input.published,
        sort: input.sort,
        updatedAt: new Date().toISOString()
      };
      return { next: { ...menu, items: menu.items.map((item) => (item.id === id ? next : item)) }, result: next };
    });
    if (existing.image && existing.image !== saved.image && isOwnedUpload(existing.image)) {
      await mediaRepository.remove(existing.image);
    }
    return saved;
  }

  public async deleteItem(id: number): Promise<void> {
    const existing = await this.getItem(id);
    await foodMenuRepository.update((menu) => ({
      next: { ...menu, items: menu.items.filter((item) => item.id !== id) },
      result: existing
    }));
    if (existing.image && isOwnedUpload(existing.image)) {
      await mediaRepository.remove(existing.image);
    }
  }
}

export const foodMenuService = new FoodMenuService();

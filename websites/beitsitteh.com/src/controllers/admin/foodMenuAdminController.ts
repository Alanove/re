import type { Request, Response } from 'express';
import { firstFile } from '../../middleware/upload.js';
import { safeParseFields } from '../../middleware/validate.js';
import { foodMenuCategoryFormSchema, foodMenuItemFormSchema, idParamSchema } from '../../schemas/adminSchemas.js';
import { foodMenuService } from '../../services/foodMenuService.js';
import { mediaService } from '../../services/mediaService.js';
import type { UploadedImage } from '../../services/pagesService.js';
import { formErrorState, params, render, setFlash } from './helpers.js';

function text(body: Record<string, unknown>, key: string): string {
  return typeof body[key] === 'string' ? body[key] : '';
}

function blankCategory(): Record<string, unknown> {
  return { id: null, key: '', nameAr: '', nameEn: '', image: '', published: true, sort: 100 };
}

function blankItem(categoryId: number | null): Record<string, unknown> {
  return {
    id: null,
    categoryId: categoryId ?? '',
    nameAr: '',
    nameEn: '',
    descriptionAr: '',
    descriptionEn: '',
    price: '',
    variants: [],
    image: '',
    published: true,
    sort: 100
  };
}

function categoryFromBody(body: Record<string, unknown>, id: number | null): Record<string, unknown> {
  return {
    id,
    key: text(body, 'key'),
    nameAr: text(body, 'nameAr'),
    nameEn: text(body, 'nameEn'),
    image: text(body, 'image'),
    published: Boolean(body.published),
    sort: text(body, 'sort')
  };
}

function itemFromBody(body: Record<string, unknown>, id: number | null): Record<string, unknown> {
  const variants = body.variants;
  const list = Array.isArray(variants) ? variants : variants && typeof variants === 'object' ? Object.values(variants as Record<string, unknown>) : [];
  return {
    id,
    categoryId: text(body, 'categoryId'),
    nameAr: text(body, 'nameAr'),
    nameEn: text(body, 'nameEn'),
    descriptionAr: text(body, 'descriptionAr'),
    descriptionEn: text(body, 'descriptionEn'),
    price: text(body, 'price'),
    variants: list,
    image: text(body, 'image'),
    published: Boolean(body.published),
    sort: text(body, 'sort')
  };
}

export class FoodMenuAdminController {
  public static async list(_req: Request, res: Response): Promise<void> {
    const [categories, items] = await Promise.all([foodMenuService.listCategories(), foodMenuService.listItems()]);
    render(res, 'menu/list', {
      pageTitle: 'Food Menu',
      categories: categories.map((category) => ({
        ...category,
        itemCount: items.filter((item) => item.categoryId === category.id).length
      })),
      items
    });
  }

  public static createCategoryForm(_req: Request, res: Response): void {
    render(res, 'menu/category-edit', { pageTitle: 'Add category', isCreate: true, category: blankCategory(), errors: {} });
  }

  public static async editCategoryForm(req: Request, res: Response): Promise<void> {
    const { id } = params(idParamSchema, req);
    const category = await foodMenuService.getCategory(id);
    render(res, 'menu/category-edit', { pageTitle: `Category: ${category.nameEn || category.nameAr}`, isCreate: false, category, errors: {} });
  }

  public static async createCategory(req: Request, res: Response): Promise<void> {
    await FoodMenuAdminController.saveCategory(req, res, null);
  }

  public static async updateCategory(req: Request, res: Response): Promise<void> {
    const { id } = params(idParamSchema, req);
    await foodMenuService.getCategory(id);
    await FoodMenuAdminController.saveCategory(req, res, id);
  }

  public static async removeCategory(req: Request, res: Response): Promise<void> {
    const { id } = params(idParamSchema, req);
    await foodMenuService.deleteCategory(id);
    res.json({ success: true, message: 'Category deleted.' });
  }

  public static async createItemForm(req: Request, res: Response): Promise<void> {
    const categories = await foodMenuService.listCategories();
    const categoryId = typeof req.query.categoryId === 'string' ? Number.parseInt(req.query.categoryId, 10) : categories[0]?.id ?? null;
    render(res, 'menu/item-edit', {
      pageTitle: 'Add dish',
      isCreate: true,
      item: blankItem(Number.isInteger(categoryId) ? categoryId : null),
      categories,
      errors: {}
    });
  }

  public static async editItemForm(req: Request, res: Response): Promise<void> {
    const { id } = params(idParamSchema, req);
    const [item, categories] = await Promise.all([foodMenuService.getItem(id), foodMenuService.listCategories()]);
    render(res, 'menu/item-edit', {
      pageTitle: `Dish: ${item.nameEn || item.nameAr}`,
      isCreate: false,
      item,
      categories,
      errors: {}
    });
  }

  public static async createItem(req: Request, res: Response): Promise<void> {
    await FoodMenuAdminController.saveItem(req, res, null);
  }

  public static async updateItem(req: Request, res: Response): Promise<void> {
    const { id } = params(idParamSchema, req);
    await foodMenuService.getItem(id);
    await FoodMenuAdminController.saveItem(req, res, id);
  }

  public static async removeItem(req: Request, res: Response): Promise<void> {
    const { id } = params(idParamSchema, req);
    await foodMenuService.deleteItem(id);
    res.json({ success: true, message: 'Dish deleted.' });
  }

  private static async saveCategory(req: Request, res: Response, id: number | null): Promise<void> {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const renderInvalid = (message: string, fields: Record<string, string>): void => {
      res.status(422);
      render(res, 'menu/category-edit', {
        pageTitle: id === null ? 'Add category' : 'Edit category',
        isCreate: id === null,
        category: categoryFromBody(body, id),
        error: message,
        errors: fields
      });
    };
    const parsed = safeParseFields(foodMenuCategoryFormSchema, body);
    if (!parsed.ok) {
      renderInvalid('Please correct the highlighted fields.', parsed.fields);
      return;
    }
    let image: UploadedImage | null = null;
    try {
      const file = firstFile(req, 'imageFile');
      image = file ? await mediaService.saveImage(file, 'menu', 'card') : null;
      const category =
        id === null ? await foodMenuService.createCategory(parsed.data, image) : await foodMenuService.updateCategory(id, parsed.data, image);
      setFlash(req, 'success', `${category.nameEn || category.nameAr} saved.`);
      res.redirect('/admin/menu');
    } catch (error) {
      if (image) {
        await mediaService.discard([image]);
      }
      const state = formErrorState(error);
      if (!state) {
        throw error;
      }
      renderInvalid(state.message, state.fields);
    }
  }

  private static async saveItem(req: Request, res: Response, id: number | null): Promise<void> {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const categories = await foodMenuService.listCategories();
    const renderInvalid = (message: string, fields: Record<string, string>): void => {
      res.status(422);
      render(res, 'menu/item-edit', {
        pageTitle: id === null ? 'Add dish' : 'Edit dish',
        isCreate: id === null,
        item: itemFromBody(body, id),
        categories,
        error: message,
        errors: fields
      });
    };
    const parsed = safeParseFields(foodMenuItemFormSchema, body);
    if (!parsed.ok) {
      renderInvalid('Please correct the highlighted fields.', parsed.fields);
      return;
    }
    let image: UploadedImage | null = null;
    try {
      const file = firstFile(req, 'imageFile');
      image = file ? await mediaService.saveImage(file, 'menu', 'card') : null;
      const item = id === null ? await foodMenuService.createItem(parsed.data, image) : await foodMenuService.updateItem(id, parsed.data, image);
      setFlash(req, 'success', `${item.nameEn || item.nameAr} saved.`);
      res.redirect('/admin/menu');
    } catch (error) {
      if (image) {
        await mediaService.discard([image]);
      }
      const state = formErrorState(error);
      if (!state) {
        throw error;
      }
      renderInvalid(state.message, state.fields);
    }
  }
}

import type { Request, Response } from 'express';
import type { MenuItem } from '../../domain/models.js';
import { emptyLocalized, pickLocalized } from '../../domain/models.js';
import { safeParseFields } from '../../middleware/validate.js';
import { menuSaveSchema, stringIdParamSchema } from '../../schemas/adminSchemas.js';
import { menusService } from '../../services/menusService.js';
import { pagesService } from '../../services/pagesService.js';
import { formErrorState, params, render, setFlash } from './helpers.js';

export class MenusAdminController {
  public static async list(_req: Request, res: Response): Promise<void> {
    render(res, 'menus/list', { pageTitle: 'Menus', menus: await menusService.list() });
  }

  public static async editForm(req: Request, res: Response): Promise<void> {
    const { id } = params(stringIdParamSchema, req);
    const menu = await menusService.get(id);
    const pages = await pagesService.getFlatList();
    render(res, 'menus/edit', {
      pageTitle: `Menu: ${menu.name}`,
      menu,
      pages: pages.map((page) => ({
        id: page.id,
        label: `${'— '.repeat(page.depth)}${pickLocalized(page.title, 'en')}`,
        url: page.url
      }))
    });
  }

  public static async update(req: Request, res: Response): Promise<void> {
    const { id } = params(stringIdParamSchema, req);
    const parsed = safeParseFields(menuSaveSchema, { ...req.body, id });
    if (!parsed.ok) {
      res.status(422);
      render(res, 'menus/edit', {
        pageTitle: 'Menu',
        menu: await menusService.get(id),
        pages: [],
        error: 'Please correct the highlighted fields.',
        errors: parsed.fields
      });
      return;
    }
    try {
      let items: MenuItem[] = [];
      try {
        items = JSON.parse(parsed.data.itemsJson) as MenuItem[];
      } catch {
        throw Object.assign(new Error('Menu items JSON is invalid.'), { status: 422 });
      }
      const normalized = items.map((item, index) => ({
        id: item.id || `item-${index + 1}`,
        title: item.title?.en !== undefined ? item.title : emptyLocalized(),
        url: item.url || '/',
        pageId: item.pageId ?? null,
        sort: item.sort ?? (index + 1) * 10,
        active: item.active !== false,
        children: Array.isArray(item.children) ? item.children : []
      }));
      await menusService.save({
        id: parsed.data.id,
        name: parsed.data.name,
        description: parsed.data.description,
        items: normalized
      });
      setFlash(req, 'success', 'Menu saved.');
      res.redirect(`/admin/menus/${id}/edit`);
    } catch (error) {
      const state = formErrorState(error);
      res.status(422);
      render(res, 'menus/edit', {
        pageTitle: 'Menu',
        menu: await menusService.get(id),
        pages: [],
        error: state?.message ?? (error instanceof Error ? error.message : 'Save failed.'),
        errors: state?.fields ?? {}
      });
    }
  }
}

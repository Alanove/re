import type { Menu, MenuItem } from '../domain/models.js';
import { NotFoundError } from '../errors/httpError.js';
import { menusRepository } from '../repositories/menusRepository.js';

function sortItems(items: MenuItem[]): MenuItem[] {
  return [...items]
    .sort((a, b) => a.sort - b.sort)
    .map((item) => ({ ...item, children: sortItems(item.children) }));
}

export class MenusService {
  public async list(): Promise<Menu[]> {
    const menus = await menusRepository.findAll();
    return menus.map((menu) => ({ ...menu, items: sortItems(menu.items) }));
  }

  public async get(id: string): Promise<Menu> {
    const menu = await menusRepository.findById(id);
    if (!menu) throw new NotFoundError('Menu not found.');
    return { ...menu, items: sortItems(menu.items) };
  }

  public async getMain(): Promise<MenuItem[]> {
    const menu = await menusRepository.findById('main');
    return sortItems(menu?.items ?? []).filter((item) => item.active);
  }

  public async getFooter(): Promise<MenuItem[]> {
    const menu = await menusRepository.findById('footer');
    return sortItems(menu?.items ?? []).filter((item) => item.active);
  }

  public async save(menu: Menu): Promise<Menu> {
    return menusRepository.replace({ ...menu, items: sortItems(menu.items) });
  }
}

export const menusService = new MenusService();

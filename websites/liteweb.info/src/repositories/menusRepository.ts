import { DATA_FILES } from '../config/paths.js';
import { defaultMenus } from '../domain/defaults.js';
import { menusFileSchema, type Menu } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class MenusRepository {
  private readonly store = new JsonFileStore<Menu[]>(DATA_FILES.menus, menusFileSchema, defaultMenus);

  public async findAll(): Promise<Menu[]> {
    return this.store.read();
  }

  public async findById(id: string): Promise<Menu | null> {
    const menus = await this.store.read();
    return menus.find((menu) => menu.id === id) ?? null;
  }

  public async saveAll(menus: Menu[]): Promise<void> {
    await this.store.write(menus);
  }

  public async replace(menu: Menu): Promise<Menu> {
    return this.store.update((menus) => {
      const index = menus.findIndex((item) => item.id === menu.id);
      if (index === -1) {
        return { next: [...menus, menu], result: menu };
      }
      const next = [...menus];
      next[index] = menu;
      return { next, result: menu };
    });
  }
}

export const menusRepository = new MenusRepository();

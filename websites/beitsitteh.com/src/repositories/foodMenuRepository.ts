import { DATA_FILES } from '../config/paths.js';
import { defaultFoodMenu } from '../domain/defaults.js';
import { foodMenuFileSchema, type FoodMenuCategory, type FoodMenuFile, type FoodMenuItem } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class FoodMenuRepository {
  private readonly store = new JsonFileStore<FoodMenuFile>(DATA_FILES.menu, foodMenuFileSchema, defaultFoodMenu);

  public async read(): Promise<FoodMenuFile> {
    return this.store.read();
  }

  public async save(menu: FoodMenuFile): Promise<FoodMenuFile> {
    await this.store.write(menu);
    return menu;
  }

  public async update<R>(mutator: (current: FoodMenuFile) => { next: FoodMenuFile; result: R }): Promise<R> {
    return this.store.update((current) => mutator(current));
  }
}

export function nextId(rows: { id: number }[]): number {
  return rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;
}

export function sortCategories(categories: FoodMenuCategory[]): FoodMenuCategory[] {
  return [...categories].sort((a, b) => a.sort - b.sort || a.id - b.id);
}

export function sortItems(items: FoodMenuItem[]): FoodMenuItem[] {
  return [...items].sort((a, b) => a.sort - b.sort || a.id - b.id);
}

export const foodMenuRepository = new FoodMenuRepository();

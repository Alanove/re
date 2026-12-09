import { DATA_FILES } from '../config/paths.js';
import { defaultHome } from '../domain/defaults.js';
import { homeSchema, type Home } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class HomeRepository {
  private readonly store = new JsonFileStore<Home>(DATA_FILES.home, homeSchema, defaultHome);

  public async get(): Promise<Home> {
    return this.store.read();
  }

  public async save(home: Home): Promise<Home> {
    await this.store.write(home);
    return home;
  }
}

export const homeRepository = new HomeRepository();

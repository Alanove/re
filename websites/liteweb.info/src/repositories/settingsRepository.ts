import { DATA_FILES } from '../config/paths.js';
import { defaultSettings } from '../domain/defaults.js';
import { settingsSchema, type Settings } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class SettingsRepository {
  private readonly store = new JsonFileStore<Settings>(DATA_FILES.settings, settingsSchema, defaultSettings);

  public async get(): Promise<Settings> {
    return this.store.read();
  }

  public async save(next: Settings): Promise<Settings> {
    const value = { ...next, updatedAt: new Date().toISOString() };
    await this.store.write(value);
    return value;
  }
}

export const settingsRepository = new SettingsRepository();
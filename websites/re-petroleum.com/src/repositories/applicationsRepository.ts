import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA_FILES } from '../config/paths.js';
import {
  applicationsIndexFileSchema,
  type ApplicationIndexEntry,
  type ApplicationPayload
} from '../domain/models.js';
import { decryptJson, encryptJson } from '../services/applicationCrypto.js';
import { JsonFileStore } from './jsonFileStore.js';

function payloadPath(id: string): string {
  return path.join(DATA_FILES.applicationsDir, `${id}.enc`);
}

export class ApplicationsRepository {
  private readonly index = new JsonFileStore<ApplicationIndexEntry[]>(
    DATA_FILES.applicationsIndex,
    applicationsIndexFileSchema,
    () => []
  );

  private async ensureDir(): Promise<void> {
    await mkdir(DATA_FILES.applicationsDir, { recursive: true });
  }

  public async findAll(): Promise<ApplicationIndexEntry[]> {
    const entries = await this.index.read();
    return entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public async findById(id: string): Promise<ApplicationIndexEntry | null> {
    const entries = await this.index.read();
    return entries.find((entry) => entry.id === id) ?? null;
  }

  public async insert(entry: ApplicationIndexEntry, payload: ApplicationPayload): Promise<ApplicationIndexEntry> {
    await this.ensureDir();
    await writeFile(payloadPath(entry.id), encryptJson(payload));
    return this.index.update((entries) => ({ next: [...entries, entry], result: entry }));
  }

  public async readPayload(id: string): Promise<ApplicationPayload> {
    const encrypted = await readFile(payloadPath(id));
    return decryptJson<ApplicationPayload>(encrypted);
  }

  public async patch(id: string, changes: Partial<Pick<ApplicationIndexEntry, 'emailed' | 'read'>>): Promise<ApplicationIndexEntry | null> {
    return this.index.update((entries) => {
      let updated: ApplicationIndexEntry | null = null;
      const next = entries.map((entry) => {
        if (entry.id !== id) {
          return entry;
        }
        updated = { ...entry, ...changes };
        return updated;
      });
      return { next, result: updated };
    });
  }

  public async remove(id: string): Promise<boolean> {
    const removed = await this.index.update((entries) => {
      const next = entries.filter((entry) => entry.id !== id);
      return { next, result: next.length !== entries.length };
    });
    if (removed) {
      try {
        await unlink(payloadPath(id));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
      }
    }
    return removed;
  }

  public async removeExpired(now = new Date()): Promise<number> {
    const cutoff = now.toISOString();
    const expired = (await this.findAll()).filter((entry) => entry.expiresAt <= cutoff);
    let count = 0;
    for (const entry of expired) {
      if (await this.remove(entry.id)) {
        count += 1;
      }
    }
    return count;
  }
}

export const applicationsRepository = new ApplicationsRepository();

import { DATA_FILES } from '../config/paths.js';
import { defaultPortfolioFile } from '../domain/defaults.js';
import { portfolioFileSchema, type PortfolioFile, type PortfolioSite } from '../domain/models.js';
import { JsonFileStore } from './jsonFileStore.js';

export class PortfolioRepository {
  private readonly store = new JsonFileStore<PortfolioFile>(DATA_FILES.portfolio, portfolioFileSchema, defaultPortfolioFile);

  public async read(): Promise<PortfolioFile> {
    return this.store.read();
  }

  public async save(file: PortfolioFile): Promise<void> {
    await this.store.write(file);
  }

  public async listSites(): Promise<PortfolioSite[]> {
    const file = await this.read();
    return file.sites;
  }

  public async findSite(id: string): Promise<PortfolioSite | null> {
    const file = await this.read();
    return file.sites.find((site) => site.id === id) ?? null;
  }

  public async upsertSite(site: PortfolioSite): Promise<PortfolioSite> {
    return this.store.update((current) => {
      const idx = current.sites.findIndex((item) => item.id === site.id);
      const sites = [...current.sites];
      if (idx === -1) sites.push(site);
      else sites[idx] = site;
      return { next: { ...current, sites }, result: site };
    });
  }

  public async removeSite(id: string): Promise<boolean> {
    return this.store.update((current) => {
      const sites = current.sites.filter((item) => item.id !== id);
      return { next: { ...current, sites }, result: sites.length !== current.sites.length };
    });
  }
}

export const portfolioRepository = new PortfolioRepository();
import type { PortfolioFile, PortfolioSite } from '../domain/models.js';
import { portfolioRepository } from '../repositories/portfolioRepository.js';

export class PortfolioService {
  public async read(): Promise<PortfolioFile> {
    return portfolioRepository.read();
  }

  public async listSites(): Promise<PortfolioSite[]> {
    return portfolioRepository.listSites();
  }

  public async listPublished(): Promise<PortfolioSite[]> {
    return (await this.listSites()).filter((site) => site.status !== 'draft');
  }

  public async getSite(id: string): Promise<PortfolioSite | null> {
    return portfolioRepository.findSite(id);
  }

  public async saveSite(site: PortfolioSite): Promise<PortfolioSite> {
    return portfolioRepository.upsertSite(site);
  }

  public async removeSite(id: string): Promise<boolean> {
    return portfolioRepository.removeSite(id);
  }
}

export const portfolioService = new PortfolioService();

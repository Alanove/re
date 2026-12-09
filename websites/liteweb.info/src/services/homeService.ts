import type { Home, HomeSectionKey } from '../domain/models.js';
import { homeRepository } from '../repositories/homeRepository.js';

export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  hero: 'Hero',
  stats: 'Stats',
  products: 'Products teaser',
  about: 'About band',
  cta: 'Call to action'
};

export class HomeService {
  public async get(): Promise<Home> {
    return homeRepository.get();
  }

  public async save(home: Home): Promise<Home> {
    return homeRepository.save({ ...home, updatedAt: new Date().toISOString() });
  }

  public sectionTitle(home: Home, key: HomeSectionKey): string {
    const section = home[key];
    if ('title' in section && section.title && typeof section.title === 'object' && 'en' in section.title) {
      return section.title.en || HOME_SECTION_LABELS[key];
    }
    if (key === 'hero' && home.hero.slides[0]) {
      return home.hero.slides[0].title.en || HOME_SECTION_LABELS.hero;
    }
    return HOME_SECTION_LABELS[key];
  }
}

export const homeService = new HomeService();

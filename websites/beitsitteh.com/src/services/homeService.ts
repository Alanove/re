import type { z } from 'zod';
import type { Home, HomeSectionKey } from '../domain/models.js';
import { mediaRepository } from '../repositories/mediaRepository.js';
import { homeRepository } from '../repositories/singletonRepositories.js';
import type { homeSectionSchemas } from '../schemas/adminSchemas.js';

type SectionInput<K extends HomeSectionKey> = z.infer<(typeof homeSectionSchemas)[K]>;

export interface HomeUploads {
  image: string | null;
  slides: { image: string | null }[];
}

export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  hero: 'Hero',
  about: 'About',
  menu: 'Menu preview',
  visit: 'Visit'
};

function isOwnedUpload(url: string): boolean {
  return url.startsWith('/uploads/') && !url.startsWith('/uploads/legacy/') && !url.startsWith('/uploads/site/');
}

function ownedMedia(home: Home): Set<string> {
  const urls = [...home.hero.slides.map((slide) => slide.image), home.about.image];
  return new Set(urls.filter(Boolean));
}

export class HomeService {
  public async get(): Promise<Home> {
    return homeRepository.get();
  }

  public sectionTitle(home: Home, key: HomeSectionKey): string {
    switch (key) {
      case 'hero':
        return home.hero.title || `${home.hero.slides.length} slide${home.hero.slides.length === 1 ? '' : 's'}`;
      case 'about':
        return home.about.title;
      case 'menu':
        return home.menu.title;
      case 'visit':
        return home.visit.title;
    }
  }

  public async updateSection<K extends HomeSectionKey>(key: K, input: SectionInput<K>, uploads: HomeUploads): Promise<Home> {
    const home = await homeRepository.get();
    const next: Home = { ...home, updatedAt: new Date().toISOString() };
    const uploadedImage = uploads.image;
    switch (key) {
      case 'hero': {
        const value = input as SectionInput<'hero'>;
        next.hero = {
          enabled: value.enabled,
          badge: value.badge,
          badgeEn: value.badgeEn,
          title: value.title,
          titleEn: value.titleEn,
          lead: value.lead,
          leadEn: value.leadEn,
          primaryCta: { label: value.primaryLabel, labelEn: value.primaryLabelEn, url: value.primaryUrl },
          secondaryCta: { label: value.secondaryLabel, labelEn: value.secondaryLabelEn, url: value.secondaryUrl },
          slides: value.slides.map((slide, index) => ({
            image: uploads.slides[index]?.image ?? slide.image
          }))
        };
        break;
      }
      case 'about': {
        const value = input as SectionInput<'about'>;
        next.about = {
          enabled: value.enabled,
          eyebrow: value.eyebrow,
          eyebrowEn: value.eyebrowEn,
          title: value.title,
          titleEn: value.titleEn,
          text: value.text,
          textEn: value.textEn,
          image: uploadedImage ?? value.image,
          primaryCta: { label: value.primaryLabel, labelEn: value.primaryLabelEn, url: value.primaryUrl }
        };
        break;
      }
      case 'menu': {
        const value = input as SectionInput<'menu'>;
        next.menu = {
          enabled: value.enabled,
          eyebrow: value.eyebrow,
          eyebrowEn: value.eyebrowEn,
          title: value.title,
          titleEn: value.titleEn,
          intro: value.intro,
          introEn: value.introEn
        };
        break;
      }
      case 'visit': {
        const value = input as SectionInput<'visit'>;
        next.visit = {
          enabled: value.enabled,
          eyebrow: value.eyebrow,
          eyebrowEn: value.eyebrowEn,
          title: value.title,
          titleEn: value.titleEn,
          intro: value.intro,
          introEn: value.introEn
        };
        break;
      }
    }
    const saved = await homeRepository.save(next);
    const serialized = JSON.stringify(saved);
    for (const url of ownedMedia(home)) {
      if (isOwnedUpload(url) && !serialized.includes(JSON.stringify(url))) {
        await mediaRepository.remove(url);
      }
    }
    return saved;
  }
}

export const homeService = new HomeService();

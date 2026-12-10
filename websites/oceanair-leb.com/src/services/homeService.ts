import type { z } from 'zod';
import type { Home, HomeSectionKey } from '../domain/models.js';
import { mediaRepository } from '../repositories/mediaRepository.js';
import { homeRepository } from '../repositories/singletonRepositories.js';
import type { homeSectionSchemas } from '../schemas/adminSchemas.js';

type SectionInput<K extends HomeSectionKey> = z.infer<(typeof homeSectionSchemas)[K]>;

export interface HomeUploads {
  image: string | null;
  slides: { image: string | null }[];
  membershipImages: (string | null)[];
}

export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  hero: 'Hero',
  video: 'Intro Video',
  about: 'About',
  services: 'Services Intro',
  memberships: 'Memberships'
};

function isOwnedUpload(url: string): boolean {
  return url.startsWith('/uploads/') && !url.startsWith('/uploads/legacy/') && !url.startsWith('/uploads/site/');
}

function ownedMedia(home: Home): Set<string> {
  const urls = [
    ...home.hero.slides.map((slide) => slide.image),
    home.about.image,
    ...home.memberships.items.map((item) => item.image)
  ];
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
      case 'video':
        return home.video.label || home.video.youtubeId || 'Video';
      case 'about':
        return home.about.title;
      case 'services':
        return home.services.title;
      case 'memberships':
        return home.memberships.title;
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
          title: value.title,
          band: value.band,
          lead: value.lead,
          primaryCta: { label: value.primaryLabel, url: value.primaryUrl },
          secondaryCta: { label: value.secondaryLabel, url: value.secondaryUrl },
          slides: value.slides.map((slide, index) => ({
            image: uploads.slides[index]?.image ?? slide.image
          }))
        };
        break;
      }
      case 'video': {
        const value = input as SectionInput<'video'>;
        next.video = { enabled: value.enabled, youtubeId: value.youtubeId, label: value.label };
        break;
      }
      case 'about': {
        const value = input as SectionInput<'about'>;
        next.about = {
          enabled: value.enabled,
          eyebrow: value.eyebrow,
          title: value.title,
          text: value.text,
          image: uploadedImage ?? value.image,
          stats: value.stats,
          yearsBadgeValue: value.yearsBadgeValue,
          yearsBadgeLabel: value.yearsBadgeLabel,
          primaryCta: { label: value.primaryLabel, url: value.primaryUrl },
          secondaryCta: { label: value.secondaryLabel, url: value.secondaryUrl }
        };
        break;
      }
      case 'services': {
        const value = input as SectionInput<'services'>;
        next.services = { enabled: value.enabled, eyebrow: value.eyebrow, title: value.title, intro: value.intro };
        break;
      }
      case 'memberships': {
        const value = input as SectionInput<'memberships'>;
        next.memberships = {
          enabled: value.enabled,
          title: value.title,
          items: value.items.map((item, index) => ({
            image: uploads.membershipImages[index] ?? item.image,
            url: item.url,
            alt: item.alt
          }))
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
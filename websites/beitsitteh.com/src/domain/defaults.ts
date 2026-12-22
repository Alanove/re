import type { FoodMenuFile, Home, Settings } from './models.js';

const EPOCH = new Date(0).toISOString();
const emptyLink = { label: '', labelEn: '', url: '' };

export function defaultSettings(): Settings {
  return {
    siteName: 'بيت ستي',
    siteNameEn: 'Beit Sitteh',
    tagline: '',
    taglineEn: '',
    description: '',
    descriptionEn: '',
    logo: '',
    favicon: '',
    contactEmail: '',
    contactPhone: '',
    contactPhoneAlt: '',
    whatsappNumber: '',
    brochureUrl: '',
    footerText: '',
    footerTextEn: '',
    copyright: '',
    hours: '',
    hoursEn: '',
    deliveryNote: '',
    deliveryNoteEn: '',
    mapsUrl: '',
    inquiryTopics: ['استفسار عام'],
    themeColor: '#641117',
    social: { facebook: '', instagram: '', tiktok: '', maps: '' },
    thankYouMessage: 'شكراً. وصلتنا رسالتك وسنتواصل معك قريباً.',
    seo: { defaultTitle: '', defaultDescription: '', defaultKeywords: '', defaultImage: '' },
    updatedAt: EPOCH
  };
}

export function defaultHome(): Home {
  return {
    hero: {
      enabled: false,
      badge: '',
      badgeEn: '',
      title: '',
      titleEn: '',
      lead: '',
      leadEn: '',
      primaryCta: emptyLink,
      secondaryCta: emptyLink,
      slides: []
    },
    about: {
      enabled: false,
      eyebrow: '',
      eyebrowEn: '',
      title: '',
      titleEn: '',
      text: '',
      textEn: '',
      image: '',
      primaryCta: emptyLink
    },
    menu: { enabled: false, eyebrow: '', eyebrowEn: '', title: '', titleEn: '', intro: '', introEn: '' },
    visit: { enabled: false, eyebrow: '', eyebrowEn: '', title: '', titleEn: '', intro: '', introEn: '' },
    updatedAt: EPOCH
  };
}

export function defaultFoodMenu(): FoodMenuFile {
  return { categories: [], items: [] };
}

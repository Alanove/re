import type { Home, Settings } from './models.js';

const EPOCH = new Date(0).toISOString();

export function defaultSettings(): Settings {
  return {
    siteName: 'Website',
    tagline: '',
    description: '',
    logo: '',
    favicon: '',
    contactEmail: 'info@example.com',
    contactPhone: '',
    whatsappNumber: '',
    brochureUrl: '',
    footerText: '',
    copyright: '',
    memberLine: '',
    inquiryTopics: ['General inquiry'],
    themeColor: '#0b3a5b',
    social: { facebook: '', instagram: '', linkedin: '', youtube: '' },
    ctaBand: { title: '', text: '', label: '' },
    thankYouMessage: 'Thank you. Your message has been received and our team will contact you shortly.',
    seo: { defaultTitle: '', defaultDescription: '', defaultKeywords: '', defaultImage: '' },
    updatedAt: EPOCH
  };
}

export function defaultHome(): Home {
  const emptyLink = { label: '', url: '' };
  return {
    hero: {
      enabled: false,
      badge: '',
      title: '',
      band: '',
      lead: '',
      primaryCta: emptyLink,
      secondaryCta: emptyLink,
      slides: []
    },
    video: { enabled: false, youtubeId: '', label: '' },
    about: {
      enabled: false,
      eyebrow: '',
      title: '',
      text: '',
      image: '',
      stats: [],
      yearsBadgeValue: '',
      yearsBadgeLabel: '',
      primaryCta: emptyLink,
      secondaryCta: emptyLink
    },
    services: { enabled: false, eyebrow: '', title: '', intro: '' },
    memberships: { enabled: false, title: '', items: [] },
    updatedAt: EPOCH
  };
}
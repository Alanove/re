import type { BlogFile, Home, Menu, PageImage, PortfolioFile, Settings } from './models.js';
import { emptyLocalized } from './models.js';

export const defaultBlogFile = (): BlogFile => ({ index: {}, posts: [] });

export const defaultPortfolioFile = (): PortfolioFile => ({ categories: [], sites: [], ui: {} });

export const defaultPagesFile = (): [] => [];

export const defaultPageImages = (): PageImage[] => [];

export const defaultMenus = (): Menu[] => [
  { id: 'main', name: 'Main navigation', description: 'Header menu', items: [] },
  { id: 'footer', name: 'Footer links', description: 'Footer quick links', items: [] }
];

export const defaultHome = (): Home => ({
  hero: {
    enabled: true,
    eyebrow: emptyLocalized(),
    slides: [
      {
        title: emptyLocalized(),
        text: emptyLocalized(),
        image: '',
        primaryCta: { label: emptyLocalized(), url: '/start-a-project' },
        secondaryCta: { label: emptyLocalized(), url: '/portfolio' }
      }
    ]
  },
  stats: { enabled: true, items: [] },
  products: {
    enabled: true,
    eyebrow: emptyLocalized(),
    title: emptyLocalized(),
    lead: emptyLocalized(),
    cards: []
  },
  about: {
    enabled: true,
    title: emptyLocalized(),
    lead: emptyLocalized(),
    text: emptyLocalized(),
    image: '',
    cta: { label: emptyLocalized(), url: '/about' }
  },
  cta: {
    enabled: true,
    title: emptyLocalized(),
    text: emptyLocalized(),
    primary: { label: emptyLocalized(), url: '/start-a-project' },
    secondary: { label: emptyLocalized(), url: '/contact' }
  },
  updatedAt: new Date().toISOString()
});

export const defaultSettings = (): Settings => ({
  siteName: 'LiteWeb',
  siteUrl: 'https://www.liteweb.info',
  publicEmail: 'hello@liteweb.info',
  phone: '+96176653348',
  whatsapp: '+96176653348',
  social: { facebook: '', x: '', instagram: '' },
  themeColor: '#3498DB',
  updatedAt: new Date().toISOString()
});

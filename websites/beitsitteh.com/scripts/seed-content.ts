import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PATHS } from '../src/config/paths.js';

const NOW = '2026-12-21T12:00:00.000Z';
const MAPS =
  'https://www.google.com/maps/search/Caf%C3%A9%20Beit%20Sitteh/@33.87771224975586,35.55022430419922,17z?hl=en';

function page(partial: Record<string, unknown>) {
  return {
    parentId: null,
    header: '',
    headerEn: '',
    summary: '',
    summaryEn: '',
    lead: '',
    leadEn: '',
    content: '',
    contentEn: '',
    status: 'published',
    kind: 'page',
    icon: '',
    heroImage: '/uploads/site/flyer-house.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: NOW,
    updatedAt: NOW,
    ...partial
  };
}

const pages = [
  page({
    id: 1,
    key: 'about',
    slug: 'about',
    title: 'عن البيت',
    titleEn: 'About',
    header: 'عن البيت',
    headerEn: 'About the house',
    summary: 'رجعنا ضجة الكانة، بس هالمرة بنفس جديد.',
    summaryEn: 'The house is back, this time with a fresh spirit.',
    lead: 'البيت هو البيت.',
    leadEn: 'The house is still the house.',
    content:
      '<p>بيت ستي بيت حجري في ساحة الدكانة، الدكوانة. رجعنا الضجة، بس بشهية جديدة، والحكاية بعد أحلى.</p><p>المنقوشة على الصاج، والمازة، والقهوة، وأكل البيت على مهل، كما كانت تطبخه ستي.</p>',
    contentEn:
      '<p>Beit Sitteh is a stone house on Al Sa7a in Dekwaneh. We brought the bustle back, with a fresh appetite, and the story is even sweeter.</p><p>Manakish from the saj, mezze, coffee and unhurried home cooking, the way grandmother made it.</p>',
    sort: 20,
    heroImage: '/uploads/site/flyer-house.webp'
  }),
  page({
    id: 2,
    key: 'menu',
    slug: 'menu',
    title: 'القائمة',
    titleEn: 'Menu',
    header: 'في أطيب من أكل ستي؟',
    headerEn: 'Is there anything better than grandmother’s cooking?',
    summary: 'من الترويقة حتى المشروبات، القائمة كما في البيت.',
    summaryEn: 'From breakfast to drinks, the printed house menu.',
    kind: 'menu',
    sort: 30,
    heroImage: '/uploads/site/flyer-house.webp'
  }),
  page({
    id: 3,
    key: 'contact',
    slug: 'contact',
    title: 'تواصل',
    titleEn: 'Contact',
    header: 'زورونا',
    headerEn: 'Visit us',
    summary: 'ساحة الدكانة، الدكوانة. التوصيل متوفر.',
    summaryEn: 'Al Sa7a, Dekwaneh. Delivery available.',
    kind: 'contact',
    sort: 40
  })
];

const menus = [
  {
    id: 'main',
    name: 'Main navigation',
    description: '',
    items: [
      { id: 'home', title: 'الرئيسية', url: '/', pageId: null, sort: 10, active: true, children: [] },
      { id: 'menu', title: 'القائمة', url: '/menu', pageId: 2, sort: 20, active: true, children: [] },
      { id: 'about', title: 'عن البيت', url: '/about', pageId: 1, sort: 30, active: true, children: [] },
      { id: 'contact', title: 'تواصل', url: '/contact', pageId: 3, sort: 40, active: true, children: [] }
    ]
  },
  {
    id: 'footer',
    name: 'Footer navigation',
    description: '',
    items: [
      { id: 'footer-menu', title: 'القائمة', url: '/menu', pageId: 2, sort: 10, active: true, children: [] },
      { id: 'footer-about', title: 'عن البيت', url: '/about', pageId: 1, sort: 20, active: true, children: [] },
      { id: 'footer-contact', title: 'تواصل', url: '/contact', pageId: 3, sort: 30, active: true, children: [] }
    ]
  }
];

const home = {
  hero: {
    enabled: true,
    badge: 'ساحة الدكانة',
    badgeEn: 'Al Sa7a, Dekwaneh',
    title: 'رجعنا ضجة الكانة',
    titleEn: 'The house is back',
    lead: 'بس هالمرة بنفس جديد. بس بشهية جديدة، والحكاية بعد أحلى.',
    leadEn: 'This time with a fresh spirit, a new appetite, and a sweeter story.',
    primaryCta: { label: 'القائمة', labelEn: 'Menu', url: '/menu' },
    secondaryCta: { label: 'تواصل', labelEn: 'Contact', url: '/contact' },
    slides: [{ image: '/uploads/site/flyer-house.webp' }]
  },
  about: {
    enabled: true,
    eyebrow: 'البيت',
    eyebrowEn: 'The house',
    title: 'البيت هو البيت',
    titleEn: 'The house is still the house',
    text: '<p>بيت ستي رجع إلى ساحة الدكانة. الحجر نفسه، والضيافة نفسها، وبشهية جديدة على المائدة.</p>',
    textEn: '<p>Beit Sitteh is back on Al Sa7a. The same stone, the same welcome, and a fresh appetite at the table.</p>',
    image: '/uploads/site/portrait.webp',
    primaryCta: { label: 'عن البيت', labelEn: 'About', url: '/about' }
  },
  menu: {
    enabled: true,
    eyebrow: 'من المطبخ',
    eyebrowEn: 'From the kitchen',
    title: 'القائمة',
    titleEn: 'The menu',
    intro: 'ترويقة، لقمة ستي، حلويات ومشروبات. الأسعار بالدولار كما في القائمة المطبوعة.',
    introEn: 'Breakfast, grandmother’s table, desserts and drinks. Prices in USD as on the printed menu.'
  },
  visit: {
    enabled: true,
    eyebrow: 'زورونا',
    eyebrowEn: 'Visit',
    title: 'ساحة الدكانة',
    titleEn: 'Al Sa7a, Dekwaneh',
    intro: 'مفتوح حتى منتصف الليل. التوصيل متوفر.',
    introEn: 'Open until midnight. Delivery available.'
  },
  updatedAt: NOW
};

const offices = [
  {
    id: 'dekwaneh',
    country: 'لبنان',
    role: 'المطعم',
    address: 'ساحة الدكانة، الدكوانة\nAl Sa7a, Dekwaneh',
    poBox: '',
    phones: ['81 774 010', '70 937 043'],
    fax: '',
    emails: [],
    mapQuery: '33.87771,35.550222',
    isPrimary: true,
    sort: 10
  }
];

const settings = {
  siteName: 'بيت ستي',
  siteNameEn: 'Beit Sitteh',
  tagline: 'رجعنا ضجة الكانة، بس هالمرة بنفس جديد',
  taglineEn: 'The house is back, this time with a fresh spirit',
  description: 'مطعم ومقهى بيت ستي في ساحة الدكانة، الدكوانة.',
  descriptionEn: 'Beit Sitteh resto-café on Al Sa7a, Dekwaneh.',
  logo: '/uploads/site/logo.webp',
  favicon: '/uploads/site/favicon.png',
  contactEmail: '',
  contactPhone: '81 774 010',
  contactPhoneAlt: '70 937 043',
  whatsappNumber: '+961 81 774 010',
  brochureUrl: '',
  footerText: 'البيت هو البيت. منقوشة، مازة، قهوة، وأكل على مهل.',
  footerTextEn: 'The house is still the house. Manakish, mezze, coffee, and unhurried food.',
  copyright: '© {year} بيت ستي. جميع الحقوق محفوظة.',
  hours: 'يومياً حتى منتصف الليل',
  hoursEn: 'Daily until midnight',
  deliveryNote: 'التوصيل متوفر',
  deliveryNoteEn: 'Delivery available',
  mapsUrl: MAPS,
  inquiryTopics: ['حجز طاولة', 'توصيل', 'استفسار عام'],
  themeColor: '#641117',
  social: {
    facebook: 'https://www.facebook.com/share/1FVMEZrLGP/?mibextid=wwXIfr',
    instagram: 'https://www.instagram.com/beitsitteh',
    tiktok: 'https://www.tiktok.com/@beit.sitteh',
    maps: MAPS
  },
  thankYouMessage: 'شكراً. وصلتنا رسالتك وسنتواصل معك قريباً.',
  seo: {
    defaultTitle: 'بيت ستي | مطعم ومقهى في الدكوانة',
    defaultDescription: 'بيت ستي في ساحة الدكانة: منقوشة، مازة، قهوة، وتوصيل.',
    defaultKeywords: 'بيت ستي, Beit Sitteh, Dekwaneh, مطعم, مقهى, منقوشة',
    defaultImage: '/uploads/site/flyer-house.webp'
  },
  updatedAt: NOW
};

const seed = {
  pages,
  menus,
  home,
  offices,
  settings
};

async function writeJson(name: string, value: unknown): Promise<void> {
  await writeFile(path.join(PATHS.data, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function main(): Promise<void> {
  await mkdir(PATHS.data, { recursive: true });
  await writeJson('pages.json', pages);
  await writeJson('page-images.json', []);
  await writeJson('menus.json', menus);
  await writeJson('home.json', home);
  await writeJson('offices.json', offices);
  await writeJson('settings.json', settings);
  await writeJson('redirects.json', []);
  await writeJson('asset-manifest.json', []);
  const seedPath = path.join(PATHS.root, 'content', 'seed.json');
  await mkdir(path.dirname(seedPath), { recursive: true });
  await writeFile(seedPath, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
  console.info('Wrote site content JSON and content/seed.json');
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

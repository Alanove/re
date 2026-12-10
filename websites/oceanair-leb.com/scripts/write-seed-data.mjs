import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataDir = path.join(root, 'data');
fs.mkdirSync(dataDir, { recursive: true });

const ts = '2026-03-11T12:00:00.000Z';

function write(name, value) {
  fs.writeFileSync(path.join(dataDir, name), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

const seaImport = `<h2>LCL Service (Less than Container Load)</h2>
<p>OCEANAIR CONSOLIDATORS sarl manages a range of import consolidation services from major ports worldwide, serving the needs of freight forwarders in Beirut. We offer competitive co-loading rates, reliable service and complete neutrality.</p>
<p>Through our network of neutral NVOCC operators worldwide, under the umbrella of the WWA, we have earned the respect and support of leading global logistics service providers.</p>
<p>Our weekly direct import services and our “NO FAIL” sailing schedules, operated with premier carriers such as CMA CGM, Maersk and MSC, have established OCEANAIR CONSOLIDATORS sarl as one of the most trusted neutral NVOCCs in Lebanon.</p>
<div class="fact-row">
<div class="fact"><strong>12</strong><span>Direct import services</span></div>
<div class="fact"><strong>3</strong><span>Premier carriers</span></div>
<div class="fact"><strong>100%</strong><span>Neutral co-loading</span></div>
</div>
<h2>FCL Service (Full Container Load)</h2>
<p>Growing demand for FCL services led us to establish a dedicated department for this type of transport. Supported by our sales policy and our network of agents, our FCL department has become a success.</p>`;

write('pages.json', [
  {
    id: 1,
    key: 'about',
    parentId: null,
    slug: 'about',
    title: 'About Us',
    header: 'About Oceanair Consolidators',
    summary: 'A pioneer of independent consolidation in Lebanon, delivering first-class service from initial inquiry to final delivery.',
    content: `<p>Since May 1998, OCEANAIR CONSOLIDATORS sarl has built substantial experience in the transport and handling of consolidated cargo.</p>
<p>With more than 35 years of experience in consolidation and logistics, OCEANAIR CONSOLIDATORS sarl is recognized as one of Lebanon’s leading neutral NVOCCs.</p>
<p>As a member of the WorldWide Alliance, we offer 12 direct import services through premier carriers including CMA CGM, Maersk and MSC.</p>`,
    status: 'published',
    kind: 'page',
    sort: 10,
    icon: '',
    heroImage: '/uploads/pages/hero-ship.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 2,
    key: 'services',
    parentId: null,
    slug: 'services',
    title: 'Services',
    header: 'Our Services',
    summary: 'Complete transport solutions by sea, air and road from a single trusted partner in Beirut.',
    content: '',
    status: 'published',
    kind: 'section',
    sort: 20,
    icon: '',
    heroImage: '/uploads/pages/container-ship.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 3,
    key: 'sea-freight-import',
    parentId: 2,
    slug: 'sea-freight-import',
    title: 'Sea Freight Import',
    header: 'Sea Freight Import',
    summary: 'LCL co-loading at competitive rates and a dedicated FCL department, from major worldwide ports to Beirut.',
    content: seaImport,
    status: 'published',
    kind: 'page',
    sort: 10,
    icon: 'i-ship',
    heroImage: '/uploads/home/slides/slider-1.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 4,
    key: 'sea-freight-export',
    parentId: 2,
    slug: 'sea-freight-export',
    title: 'Sea Freight Export',
    header: 'Sea Freight Export',
    summary: 'Worldwide LCL export to more than 2,165 destinations, tracked until the consignee collects.',
    content: '<p>Worldwide LCL export service offering more than 2,165 destinations with tracking and tracing until collection from our agents’ warehouses worldwide.</p>',
    status: 'published',
    kind: 'page',
    sort: 20,
    icon: 'i-export',
    heroImage: '/uploads/home/slides/slider-2.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 5,
    key: 'air-freight',
    parentId: 2,
    slug: 'air-freight',
    title: 'Air Freight',
    header: 'Air Freight',
    summary: 'Door-to-airport air logistics run to Cargo 2000 procedures across our agent network.',
    content: '<p>Door-to-airport air logistics operated according to Cargo 2000 procedures across our global agent network.</p>',
    status: 'published',
    kind: 'page',
    sort: 30,
    icon: 'i-plane',
    heroImage: '/uploads/pages/air.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 6,
    key: 'land-freight',
    parentId: 2,
    slug: 'land-freight',
    title: 'Land Freight',
    header: 'Land Freight',
    summary: 'Weekly consolidation to Lattakia in one day, and FCL transshipment from Beirut to Iraq.',
    content: '<p>Weekly consolidation to Lattakia and FCL transshipment from Beirut to Iraq through our road freight services.</p>',
    status: 'published',
    kind: 'page',
    sort: 40,
    icon: 'i-truck',
    heroImage: '/uploads/pages/truck.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 7,
    key: 'relocation-services',
    parentId: 2,
    slug: 'relocation-services',
    title: 'Relocation Services',
    header: 'Relocation Services',
    summary: 'International household moves door to door through our global movers network.',
    content: '<p>International household moves door to door through our global movers network.</p>',
    status: 'published',
    kind: 'page',
    sort: 50,
    icon: 'i-home',
    heroImage: '/uploads/pages/relocation.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 8,
    key: 'warehousing',
    parentId: 2,
    slug: 'warehousing',
    title: 'Warehousing',
    header: 'Warehousing',
    summary: 'Customs-approved warehouse inside the Beirut port secured area, with 1,500 cbm capacity.',
    content: '<p>Our customs-approved warehouse inside the Beirut port secured area offers 1,500 cbm capacity, run by our team of eight warehouse professionals.</p>',
    status: 'published',
    kind: 'page',
    sort: 60,
    icon: 'i-box',
    heroImage: '/uploads/pages/warehouse.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 9,
    key: 'sailing-schedule',
    parentId: null,
    slug: 'sailing-schedule',
    title: 'Sailing Schedule',
    header: 'Sailing Schedule',
    summary: 'Weekly “no fail” sailings to Beirut and worldwide export consolidation. Search live schedules from the WorldWide Alliance.',
    content: '',
    status: 'published',
    kind: 'page',
    sort: 30,
    icon: '',
    heroImage: '/uploads/pages/hero-ship.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 10,
    key: 'tracking',
    parentId: null,
    slug: 'tracking',
    title: 'Track & Trace',
    header: 'Track & Trace',
    summary: 'Search live shipment status through the WorldWide Alliance tracking service.',
    content: '',
    status: 'published',
    kind: 'page',
    sort: 40,
    icon: '',
    heroImage: '/uploads/pages/port.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  },
  {
    id: 11,
    key: 'contact',
    parentId: null,
    slug: 'contact',
    title: 'Contact Us',
    header: 'Contact Us',
    summary: 'Reach our central desks for pre-alerts, quotes and cargo status.',
    content: '',
    status: 'published',
    kind: 'contact',
    sort: 50,
    icon: '',
    heroImage: '/uploads/pages/port.webp',
    heroVideo: '',
    seo: { title: '', description: '', keywords: '' },
    createdAt: ts,
    updatedAt: ts
  }
]);

write('menus.json', [
  {
    id: 'main',
    name: 'Main navigation',
    description: '',
    items: [
      { id: 'home', title: 'Home', url: '/', pageId: null, sort: 10, active: true, children: [] },
      { id: 'about', title: 'About Us', url: '/about', pageId: 1, sort: 20, active: true, children: [] },
      {
        id: 'services',
        title: 'Services',
        url: '/services',
        pageId: 2,
        sort: 30,
        active: true,
        children: [
          { id: 'sea-import', title: 'Sea Freight Import', url: '/services/sea-freight-import', pageId: 3, sort: 10, active: true, children: [] },
          { id: 'sea-export', title: 'Sea Freight Export', url: '/services/sea-freight-export', pageId: 4, sort: 20, active: true, children: [] },
          { id: 'air', title: 'Air Freight', url: '/services/air-freight', pageId: 5, sort: 30, active: true, children: [] },
          { id: 'land', title: 'Land Freight', url: '/services/land-freight', pageId: 6, sort: 40, active: true, children: [] },
          { id: 'relocation', title: 'Relocation Services', url: '/services/relocation-services', pageId: 7, sort: 50, active: true, children: [] },
          { id: 'warehouse', title: 'Warehousing', url: '/services/warehousing', pageId: 8, sort: 60, active: true, children: [] }
        ]
      },
      { id: 'sailing', title: 'Sailing Schedule', url: '/sailing-schedule', pageId: 9, sort: 40, active: true, children: [] },
      { id: 'tracking', title: 'Track & Trace', url: '/tracking', pageId: 10, sort: 50, active: true, children: [] },
      { id: 'contact', title: 'Contact Us', url: '/contact', pageId: 11, sort: 60, active: true, children: [] }
    ]
  },
  {
    id: 'footer',
    name: 'Footer',
    description: '',
    items: [
      { id: 'f-about', title: 'About Us', url: '/about', pageId: 1, sort: 10, active: true, children: [] },
      { id: 'f-sailing', title: 'Sailing Schedule', url: '/sailing-schedule', pageId: 9, sort: 20, active: true, children: [] },
      { id: 'f-tracking', title: 'Track & Trace', url: '/tracking', pageId: 10, sort: 30, active: true, children: [] },
      { id: 'f-contact', title: 'Contact Us', url: '/contact', pageId: 11, sort: 40, active: true, children: [] }
    ]
  }
]);

write('home.json', {
  hero: {
    enabled: true,
    badge: "Lebanon's Premier Independent NVOCC",
    title: "Consolidating the world's cargo through Beirut.",
    band: 'Global Consolidation Services',
    lead: 'Neutral LCL and FCL consolidation from the world\'s major ports to Beirut, with our own customs-approved warehouse inside Beirut port.',
    primaryCta: { label: 'Sailing Schedule', url: '/sailing-schedule' },
    secondaryCta: { label: 'Track & Trace', url: '/tracking' },
    slides: [
      { image: '/uploads/home/slides/slider-1.webp' },
      { image: '/uploads/home/slides/slider-2.webp' },
      { image: '/uploads/home/slides/slider-3.webp' },
      { image: '/uploads/home/slides/slider-4.webp' },
      { image: '/uploads/home/slides/slider-5.webp' },
      { image: '/uploads/home/slides/slider-6.webp' }
    ]
  },
  video: {
    enabled: true,
    youtubeId: 'ioJ2m-B_T3s',
    label: 'Get to know us better by watching a brief introductory video about our history, team and services'
  },
  about: {
    enabled: true,
    eyebrow: 'About Oceanair Consolidators',
    title: "One of Lebanon's leading neutral NVOCCs, since 1998.",
    text: '<p>Since May 1998, OCEANAIR CONSOLIDATORS sarl has built substantial experience and expertise in the transport and handling of consolidated cargo. Our professionalism in this specialized field rests on a firm commitment to delivering refined services to every client.</p>',
    image: '/uploads/pages/port.webp',
    stats: [
      { value: '3200+', label: 'Origins served worldwide' },
      { value: '12', label: 'Direct import services' },
      { value: '1439 m²', label: 'Bonded warehouse at Beirut port' },
      { value: '8', label: 'Warehouse professionals' }
    ],
    yearsBadgeValue: '35+',
    yearsBadgeLabel: 'years of\nconsolidation',
    primaryCta: { label: 'More about us', url: '/about' },
    secondaryCta: { label: 'Contact our team', url: '/contact' }
  },
  services: {
    enabled: true,
    eyebrow: 'What we do',
    title: 'Complete transport solutions, one trusted partner.',
    intro: 'From a single pallet to full containers, by sea, air or road.'
  },
  memberships: {
    enabled: true,
    title: 'Proud member of',
    items: [
      { image: '/uploads/home/memberships/member-wwa.webp', url: 'https://www.wwalliance.com/', alt: 'WorldWide Alliance' },
      { image: '/uploads/home/memberships/member-fiata.webp', url: 'http://www.fiata.com/', alt: 'FIATA' },
      { image: '/uploads/home/memberships/member-lfs.webp', url: 'http://www.lfs-lb.org/', alt: 'Lebanese Forwarders Syndicate' }
    ]
  },
  updatedAt: ts
});

write('settings.json', {
  siteName: 'OCEANAIR CONSOLIDATORS',
  tagline: 'Global Consolidation Services',
  description: "Lebanon's independent NVOCC since 1998. Neutral consolidation, global reach.",
  logo: '/uploads/site/logo.webp',
  favicon: '/uploads/site/favicon.png',
  contactEmail: 'info@oceanair-leb.com',
  contactPhone: '+961 1 58 66 00',
  whatsappNumber: '',
  brochureUrl: '',
  footerText: "Lebanon's independent NVOCC since 1998. Neutral consolidation, global reach.",
  copyright: '© {year} OCEANAIR CONSOLIDATORS s.a.r.l. All rights reserved.',
  memberLine: 'Member of WorldWide Alliance · FIATA · LFS',
  inquiryTopics: ['General inquiry', 'Request a quote', 'Sailing schedule', 'Tracking', 'Warehouse'],
  themeColor: '#0E73B9',
  social: {
    facebook: 'https://www.facebook.com/Oceanair-consolidators-sarl-265386213544446/',
    instagram: 'https://www.instagram.com/',
    linkedin: 'https://www.linkedin.com/company/oceanair-consolidators',
    youtube: 'https://www.youtube.com/channel/UC9auQ7sB9_lsgWw4AfL2Uyg'
  },
  ctaBand: { title: 'Ready to ship with Oceanair?', text: '', label: '' },
  thankYouMessage: 'Thank you. Your message has been received and our team will contact you shortly.',
  seo: {
    defaultTitle: 'OCEANAIR CONSOLIDATORS | Global Consolidation Services, Beirut',
    defaultDescription: "Lebanon's neutral NVOCC since 1998. LCL and FCL sea freight, air and land freight, relocation and bonded warehousing at Beirut port.",
    defaultKeywords: 'Oceanair, NVOCC, LCL, FCL, Beirut, consolidation, freight forwarding',
    defaultImage: '/uploads/pages/hero-ship.webp'
  },
  updatedAt: ts
});

write('offices.json', [
  {
    id: 'beirut-free-zone',
    country: 'Lebanon',
    role: 'Beirut Port Logistics Free Zone',
    address: 'Beirut Port Logistics Free Zone area, lot number L2, 1104 2060 Beirut, Lebanon',
    poBox: '17-5686',
    phones: ['+961 1 58 66 00'],
    fax: '',
    emails: ['info@oceanair-leb.com', 'rfq@oceanair-leb.com', 'warehouse@oceanair-leb.com'],
    mapQuery: 'Beirut Port Logistics Free Zone, Beirut, Lebanon',
    isPrimary: true,
    sort: 10
  }
]);

write('redirects.json', [
  { from: '/default.htm', to: '/' },
  { from: '/index.htm', to: '/' },
  { from: '/aboutus.htm', to: '/about' },
  { from: '/about.htm', to: '/about' },
  { from: '/services.htm', to: '/services' },
  { from: '/contactus.htm', to: '/contact' },
  { from: '/contact.htm', to: '/contact' },
  { from: '/sailingschedule.htm', to: '/sailing-schedule' },
  { from: '/tracking.htm', to: '/tracking' }
]);

write('page-images.json', []);
write('users.json', []);
write('submissions.json', []);
write('asset-manifest.json', []);
console.log('Seed data written to data/');
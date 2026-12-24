import { z } from 'zod';

const localOrRemoteUrl = z.string().max(2048);
const isoDate = z.iso.datetime();

export const pageStatusSchema = z.enum(['published', 'draft']);
export const pageKindSchema = z.enum(['page', 'section', 'contact', 'menu', 'footer']);

export const pageSchema = z.object({
  id: z.number().int().positive(),
  key: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/),
  parentId: z.number().int().positive().nullable(),
  slug: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/),
  title: z.string().min(1).max(200),
  titleEn: z.string().max(200).default(''),
  header: z.string().max(200),
  headerEn: z.string().max(200).default(''),
  summary: z.string().max(2000),
  summaryEn: z.string().max(2000).default(''),
  lead: z.string().max(2000).default(''),
  leadEn: z.string().max(2000).default(''),
  content: z.string(),
  contentEn: z.string().default(''),
  status: pageStatusSchema,
  kind: pageKindSchema,
  sort: z.number().int(),
  icon: z.string().max(60),
  heroImage: localOrRemoteUrl,
  heroVideo: localOrRemoteUrl.default(''),
  seo: z.object({
    title: z.string().max(200),
    description: z.string().max(400),
    keywords: z.string().max(500)
  }),
  createdAt: isoDate,
  updatedAt: isoDate
});
export type Page = z.infer<typeof pageSchema>;
export const pagesFileSchema = z.array(pageSchema);

export const pageImageSchema = z.object({
  id: z.number().int().positive(),
  pageId: z.number().int().positive(),
  sort: z.number().int(),
  caption: z.string().max(300),
  src: localOrRemoteUrl,
  width: z.number().int().nonnegative().nullable(),
  height: z.number().int().nonnegative().nullable(),
  createdAt: isoDate
});
export type PageImage = z.infer<typeof pageImageSchema>;
export const pageImagesFileSchema = z.array(pageImageSchema);

export interface MenuItem {
  id: string;
  title: string;
  url: string;
  pageId: number | null;
  sort: number;
  active: boolean;
  children: MenuItem[];
}
export const menuItemSchema: z.ZodType<MenuItem> = z.lazy(() =>
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(1).max(120),
    url: z.string().min(1).max(500),
    pageId: z.number().int().positive().nullable(),
    sort: z.number().int(),
    active: z.boolean(),
    children: z.array(menuItemSchema)
  })
);
export const menuSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(120),
  description: z.string().max(300),
  items: z.array(menuItemSchema)
});
export type Menu = z.infer<typeof menuSchema>;
export const menusFileSchema = z.array(menuSchema);

export const linkSchema = z.object({ label: z.string().max(80), labelEn: z.string().max(80).default(''), url: z.string().max(500) });
export type Link = z.infer<typeof linkSchema>;

export const HERO_SLIDES_MAX = 6;

export const heroSlideSchema = z.object({
  image: localOrRemoteUrl
});
export type HeroSlide = z.infer<typeof heroSlideSchema>;

export const homeSchema = z.object({
  hero: z.object({
    enabled: z.boolean(),
    badge: z.string().max(120),
    badgeEn: z.string().max(120).default(''),
    title: z.string().max(200),
    titleEn: z.string().max(200).default(''),
    lead: z.string().max(600),
    leadEn: z.string().max(600).default(''),
    primaryCta: linkSchema,
    secondaryCta: linkSchema,
    slides: z.array(heroSlideSchema).max(HERO_SLIDES_MAX)
  }),
  about: z.object({
    enabled: z.boolean(),
    eyebrow: z.string().max(80),
    eyebrowEn: z.string().max(80).default(''),
    title: z.string().max(160),
    titleEn: z.string().max(160).default(''),
    text: z.string().max(20_000),
    textEn: z.string().max(20_000).default(''),
    image: localOrRemoteUrl,
    primaryCta: linkSchema
  }),
  menu: z.object({
    enabled: z.boolean(),
    eyebrow: z.string().max(80),
    eyebrowEn: z.string().max(80).default(''),
    title: z.string().max(160),
    titleEn: z.string().max(160).default(''),
    intro: z.string().max(400),
    introEn: z.string().max(400).default('')
  }),
  visit: z.object({
    enabled: z.boolean(),
    eyebrow: z.string().max(80),
    eyebrowEn: z.string().max(80).default(''),
    title: z.string().max(160),
    titleEn: z.string().max(160).default(''),
    intro: z.string().max(400),
    introEn: z.string().max(400).default('')
  }),
  updatedAt: isoDate
});
export type Home = z.infer<typeof homeSchema>;
export const homeSectionKeys = ['hero', 'about', 'menu', 'visit'] as const;
export type HomeSectionKey = (typeof homeSectionKeys)[number];

export const redirectSchema = z.object({
  from: z.string().startsWith('/').max(500),
  to: z.string().startsWith('/').max(500)
});
export type Redirect = z.infer<typeof redirectSchema>;
export const redirectsFileSchema = z.array(redirectSchema);

export const officeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  country: z.string().min(1).max(80),
  role: z.string().max(120),
  address: z.string().max(300),
  poBox: z.string().max(80),
  phones: z.array(z.string().min(1).max(40)).max(8),
  fax: z.string().max(40),
  emails: z.array(z.email()).max(4),
  mapQuery: z.string().max(200).default(''),
  isPrimary: z.boolean(),
  sort: z.number().int()
});
export type Office = z.infer<typeof officeSchema>;
export const officesFileSchema = z.array(officeSchema);

export const settingsSchema = z.object({
  siteName: z.string().min(1).max(120),
  siteNameEn: z.string().max(120).default(''),
  tagline: z.string().max(200),
  taglineEn: z.string().max(200).default(''),
  description: z.string().max(400),
  descriptionEn: z.string().max(400).default(''),
  logo: localOrRemoteUrl,
  favicon: localOrRemoteUrl,
  contactEmail: z.email().or(z.literal('')),
  contactPhone: z.string().max(40),
  contactPhoneAlt: z.string().max(40).default(''),
  whatsappNumber: z.string().max(40).default(''),
  brochureUrl: z.string().max(500),
  footerText: z.string().max(400),
  footerTextEn: z.string().max(400).default(''),
  copyright: z.string().max(200),
  hours: z.string().max(400).default(''),
  hoursEn: z.string().max(400).default(''),
  deliveryNote: z.string().max(200).default(''),
  deliveryNoteEn: z.string().max(200).default(''),
  mapsUrl: z.string().max(500).default(''),
  inquiryTopics: z.array(z.string().min(1).max(80)).min(1).max(12),
  themeColor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default('#641117'),
  social: z
    .object({
      facebook: z.string().max(500),
      instagram: z.string().max(500),
      tiktok: z.string().max(500).default(''),
      maps: z.string().max(500).default('')
    })
    .default({ facebook: '', instagram: '', tiktok: '', maps: '' }),
  thankYouMessage: z.string().max(400).default('شكراً. وصلتنا رسالتك وسنتواصل معك قريباً.'),
  seo: z.object({
    defaultTitle: z.string().max(200),
    defaultDescription: z.string().max(400),
    defaultKeywords: z.string().max(500),
    defaultImage: localOrRemoteUrl
  }),
  updatedAt: isoDate
});
export type Settings = z.infer<typeof settingsSchema>;

export const menuPriceVariantSchema = z.object({
  label: z.string().max(40),
  labelEn: z.string().max(40).default(''),
  price: z.string().max(40)
});
export type MenuPriceVariant = z.infer<typeof menuPriceVariantSchema>;

export const foodMenuItemSchema = z.object({
  id: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  nameAr: z.string().min(1).max(160),
  nameEn: z.string().max(160).default(''),
  descriptionAr: z.string().max(400).default(''),
  descriptionEn: z.string().max(400).default(''),
  price: z.string().max(40).default(''),
  variants: z.array(menuPriceVariantSchema).max(8).default([]),
  image: localOrRemoteUrl.default(''),
  imageWidth: z.number().int().nonnegative().nullable().default(null),
  imageHeight: z.number().int().nonnegative().nullable().default(null),
  published: z.boolean(),
  sort: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate
});
export type FoodMenuItem = z.infer<typeof foodMenuItemSchema>;

export const foodMenuCategorySchema = z.object({
  id: z.number().int().positive(),
  key: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/),
  nameAr: z.string().min(1).max(120),
  nameEn: z.string().max(120).default(''),
  image: localOrRemoteUrl.default(''),
  imageWidth: z.number().int().nonnegative().nullable().default(null),
  imageHeight: z.number().int().nonnegative().nullable().default(null),
  published: z.boolean(),
  sort: z.number().int(),
  createdAt: isoDate,
  updatedAt: isoDate
});
export type FoodMenuCategory = z.infer<typeof foodMenuCategorySchema>;

export const foodMenuFileSchema = z.object({
  categories: z.array(foodMenuCategorySchema),
  items: z.array(foodMenuItemSchema)
});
export type FoodMenuFile = z.infer<typeof foodMenuFileSchema>;

export const userRoleSchema = z.enum(['admin', 'editor']);
export type UserRole = z.infer<typeof userRoleSchema>;
export const userSchema = z.object({
  id: z.number().int().positive(),
  email: z.email(),
  name: z.string().min(1).max(120),
  role: userRoleSchema,
  passwordHash: z.string().startsWith('scrypt$'),
  active: z.boolean(),
  lastLoginAt: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate
});
export type User = z.infer<typeof userSchema>;
export type PublicUser = Omit<User, 'passwordHash'>;
export const usersFileSchema = z.array(userSchema);

export const submissionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120),
  email: z.email(),
  company: z.string().max(160),
  phone: z.string().max(40),
  topic: z.string().max(80),
  productId: z.number().int().positive().nullable().default(null),
  productName: z.string().max(200).default(''),
  message: z.string().min(1).max(5000),
  ip: z.string().max(64),
  userAgent: z.string().max(400),
  emailed: z.boolean(),
  read: z.boolean(),
  createdAt: isoDate
});
export type Submission = z.infer<typeof submissionSchema>;
export const submissionsFileSchema = z.array(submissionSchema);

import { z } from 'zod';
import {
  HERO_SLIDES_MAX,
  HOME_CARDS_MAX,
  HOME_STATS_MAX,
  homeSectionKeys,
  pageKindSchema,
  userRoleSchema
} from '../domain/models.js';
import { captchaField } from './captchaSchemas.js';
import {
  checkbox,
  imagePath,
  intField,
  linkUrl,
  materialIcon,
  optionalTrimmed,
  requiredTrimmed,
  rows,
  videoPath
} from './formHelpers.js';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(200),
  captcha: captchaField
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });
export const stringIdParamSchema = z.object({ id: z.string().regex(/^[a-z0-9-]{1,80}$/) });
export const uuidParamSchema = z.object({ id: z.uuid() });
export const pageKeyParamSchema = z.object({ key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9-]*$/) });
export const homeSectionParamSchema = z.object({
  key: z.enum(homeSectionKeys)
});

const localizedField = z.object({
  en: z.string().max(200_000).default(''),
  ar: z.string().max(200_000).default('')
});

const galleryRowSchema = z.object({
  id: z.coerce.number().int().positive(),
  caption: localizedField,
  sort: intField(0, 1_000_000),
  remove: checkbox
});

const mediaPath = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .transform((value) => value ?? '')
  .refine(
    (value) =>
      value === '' ||
      value.startsWith('/uploads/') ||
      value.startsWith('/images/') ||
      /^https:\/\//i.test(value),
    { message: 'Use an uploaded file, /images/ path, or https link' }
  );

export const pageFormSchema = z.object({
  title: localizedField,
  header: localizedField,
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80)
    .optional()
    .transform((value) => value ?? '')
    .refine((value) => value === '' || /^[a-z0-9][a-z0-9_-]*$/.test(value), {
      message: 'Use lowercase letters, numbers, dashes or underscores'
    }),
  parentId: z
    .string()
    .optional()
    .transform((value) => (value === undefined || value === '' ? null : Number.parseInt(value, 10)))
    .refine((value) => value === null || (Number.isInteger(value) && value > 0), { message: 'Choose a valid parent page' }),
  summary: localizedField,
  content: localizedField,
  published: checkbox,
  kind: pageKindSchema,
  sort: intField(0, 1_000_000),
  icon: materialIcon,
  heroImage: mediaPath,
  removeHeroImage: checkbox,
  heroVideo: videoPath,
  removeHeroVideo: checkbox,
  seoTitle: localizedField,
  seoDescription: localizedField,
  seoKeywords: localizedField,
  gallery: rows(galleryRowSchema, 1000)
});
export type PageFormInput = z.infer<typeof pageFormSchema>;

export const homeSectionSchemas = {
  hero: z.object({
    enabled: checkbox,
    eyebrow: localizedField,
    slides: rows(
      z.object({
        title: localizedField,
        text: localizedField,
        image: mediaPath,
        primaryLabel: localizedField,
        primaryUrl: linkUrl,
        secondaryLabel: localizedField,
        secondaryUrl: linkUrl
      }),
      HERO_SLIDES_MAX
    )
  }),
  stats: z.object({
    enabled: checkbox,
    items: rows(
      z.object({
        value: localizedField,
        label: localizedField
      }),
      HOME_STATS_MAX
    )
  }),
  products: z.object({
    enabled: checkbox,
    eyebrow: localizedField,
    title: localizedField,
    lead: localizedField,
    cards: rows(
      z.object({
        title: localizedField,
        text: localizedField,
        href: linkUrl,
        icon: materialIcon
      }),
      HOME_CARDS_MAX
    )
  }),
  about: z.object({
    enabled: checkbox,
    title: localizedField,
    lead: localizedField,
    text: localizedField,
    image: mediaPath,
    ctaLabel: localizedField,
    ctaUrl: linkUrl
  }),
  cta: z.object({
    enabled: checkbox,
    title: localizedField,
    text: localizedField,
    primaryLabel: localizedField,
    primaryUrl: linkUrl,
    secondaryLabel: localizedField,
    secondaryUrl: linkUrl
  })
} as const;

export const blogPostFormSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  slug: z.string().regex(/^blog-[a-z0-9-]+$/),
  status: z.enum(['published', 'draft']),
  dateIso: z.string().min(4),
  readMinutes: z.coerce.number().int().min(0).max(120).optional(),
  portfolioId: optionalTrimmed(80),
  visitUrl: optionalTrimmed(500),
  heroImage: optionalTrimmed(500),
  title: localizedField,
  pageTitle: localizedField,
  description: localizedField,
  excerpt: localizedField,
  category: localizedField,
  date: localizedField,
  imageAlt: localizedField,
  intro: localizedField,
  content: localizedField,
  visitLabel: localizedField.optional()
});

export const blogIndexFormSchema = z.object({
  title: localizedField,
  description: localizedField,
  crumb: localizedField,
  eyebrow: localizedField,
  heading: localizedField,
  lead: localizedField,
  readPost: localizedField,
  published: localizedField,
  minRead: localizedField,
  visitSite: localizedField,
  seePortfolio: localizedField,
  allPosts: localizedField,
  readStory: localizedField
});

export const portfolioSiteFormSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  url: z.url(),
  category: requiredTrimmed(40, 'Category'),
  status: z.enum(['published', 'draft']),
  blogSlug: optionalTrimmed(120),
  image: optionalTrimmed(500),
  name: localizedField,
  description: localizedField
});

export const uploadImageBodySchema = z.object({
  pageKey: z.string().max(80).default('generic')
});

const inquiriesQueryString = z
  .union([z.string(), z.undefined()])
  .transform((value) => (typeof value === 'string' ? value.trim() : ''))
  .catch('');

const inquiriesDateQuery = inquiriesQueryString
  .transform((value) => {
    if (!value) {
      return '';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return '';
    }
    const [year, month, day] = value.split('-').map(Number);
    const check = new Date(year, month - 1, day);
    if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
      return '';
    }
    return value;
  })
  .catch('');

export const inquiriesListQuerySchema = z.object({
  q: inquiriesQueryString.pipe(z.string().max(200)).catch(''),
  topic: inquiriesQueryString.pipe(z.string().max(80)).catch(''),
  from: inquiriesDateQuery,
  to: inquiriesDateQuery,
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1).catch(1)
});

export const pageImagesQuerySchema = z.object({
  pageKey: z.string().max(80).default('generic'),
  pageId: z.string().optional()
});

export const settingsFormSchema = z.object({
  siteName: requiredTrimmed(120, 'Site name'),
  siteUrl: z.string().url().optional().or(z.literal('')),
  publicEmail: z.string().trim().pipe(z.email()),
  phone: optionalTrimmed(40),
  whatsapp: optionalTrimmed(40),
  analyticsId: optionalTrimmed(40),
  themeColor: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default('#3498DB'),
  socialFacebook: optionalTrimmed(500),
  socialX: optionalTrimmed(500),
  socialInstagram: optionalTrimmed(500),
  logo: optionalTrimmed(500),
  favicon: optionalTrimmed(500),
  seoImage: optionalTrimmed(500),
  brochureUrl: optionalTrimmed(500),
  seo: z
    .object({
      defaultTitle: localizedField.optional(),
      defaultDescription: localizedField.optional()
    })
    .optional()
});

export const userCreateSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  name: requiredTrimmed(120, 'Name'),
  role: userRoleSchema,
  active: checkbox,
  password: z.string().min(12).max(200)
});

export const userUpdateSchema = userCreateSchema.extend({
  password: z.union([z.string().min(12).max(200), z.literal('')]).optional()
});

export const profileSchema = z.object({
  name: requiredTrimmed(120, 'Name'),
  currentPassword: z.string().max(200).optional(),
  password: z.string().max(200).optional()
});

export const menuSaveSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: requiredTrimmed(120, 'Name'),
  description: optionalTrimmed(300),
  itemsJson: z.string().max(500_000)
});

// silence unused if tree-shaken
void imagePath;

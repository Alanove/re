import { z } from 'zod';
import { HERO_SLIDES_MAX, homeSectionKeys, menuItemSchema, pageKindSchema, userRoleSchema } from '../domain/models.js';
import {
  checkbox,
  httpsUrl,
  imagePath,
  intField,
  lines,
  linkUrl,
  materialIcon,
  optionalTrimmed,
  requiredTrimmed,
  rows,
  videoPath
} from './formHelpers.js';
import { captchaField } from './captchaSchemas.js';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(200),
  captcha: captchaField
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });
export const stringIdParamSchema = z.object({ id: z.string().regex(/^[a-z0-9-]{1,80}$/) });
export const uuidParamSchema = z.object({ id: z.uuid() });
export const imageIdParamsSchema = z.object({ id: z.coerce.number().int().positive(), imageId: z.coerce.number().int().positive() });

const galleryRowSchema = z.object({
  id: z.coerce.number().int().positive(),
  caption: optionalTrimmed(300),
  sort: intField(0, 1_000_000),
  remove: checkbox
});

export const pageFormSchema = z.object({
  title: requiredTrimmed(200, 'Title'),
  titleEn: optionalTrimmed(200),
  header: optionalTrimmed(200),
  headerEn: optionalTrimmed(200),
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
  summary: optionalTrimmed(2000),
  summaryEn: optionalTrimmed(2000),
  lead: optionalTrimmed(2000),
  leadEn: optionalTrimmed(2000),
  content: z.string().max(500_000).optional().transform((value) => value ?? ''),
  contentEn: z.string().max(500_000).optional().transform((value) => value ?? ''),
  published: checkbox,
  kind: pageKindSchema,
  sort: intField(0, 1_000_000),
  icon: materialIcon,
  heroImage: imagePath,
  removeHeroImage: checkbox,
  heroVideo: videoPath,
  removeHeroVideo: checkbox,
  seoTitle: optionalTrimmed(200),
  seoDescription: optionalTrimmed(400),
  seoKeywords: optionalTrimmed(500),
  gallery: rows(galleryRowSchema, 1000)
});
export type PageFormInput = z.infer<typeof pageFormSchema>;

export const homeSectionSchemas = {
  hero: z.object({
    enabled: checkbox,
    badge: optionalTrimmed(120),
    badgeEn: optionalTrimmed(120),
    title: requiredTrimmed(200, 'Title'),
    titleEn: optionalTrimmed(200),
    lead: optionalTrimmed(600),
    leadEn: optionalTrimmed(600),
    primaryLabel: optionalTrimmed(80),
    primaryLabelEn: optionalTrimmed(80),
    primaryUrl: linkUrl,
    secondaryLabel: optionalTrimmed(80),
    secondaryLabelEn: optionalTrimmed(80),
    secondaryUrl: linkUrl,
    slides: rows(
      z.object({
        image: imagePath
      }),
      HERO_SLIDES_MAX
    )
  }),
  about: z.object({
    enabled: checkbox,
    eyebrow: optionalTrimmed(80),
    eyebrowEn: optionalTrimmed(80),
    title: requiredTrimmed(160, 'Title'),
    titleEn: optionalTrimmed(160),
    text: z.string().max(20_000).optional().transform((value) => value ?? ''),
    textEn: z.string().max(20_000).optional().transform((value) => value ?? ''),
    image: imagePath,
    primaryLabel: optionalTrimmed(80),
    primaryLabelEn: optionalTrimmed(80),
    primaryUrl: linkUrl
  }),
  menu: z.object({
    enabled: checkbox,
    eyebrow: optionalTrimmed(80),
    eyebrowEn: optionalTrimmed(80),
    title: requiredTrimmed(160, 'Title'),
    titleEn: optionalTrimmed(160),
    intro: optionalTrimmed(400),
    introEn: optionalTrimmed(400)
  }),
  visit: z.object({
    enabled: checkbox,
    eyebrow: optionalTrimmed(80),
    eyebrowEn: optionalTrimmed(80),
    title: requiredTrimmed(160, 'Title'),
    titleEn: optionalTrimmed(160),
    intro: optionalTrimmed(400),
    introEn: optionalTrimmed(400)
  })
} as const;

export const homeSectionParamSchema = z.object({
  key: z.enum(homeSectionKeys)
});

const menuItemsJson = z
  .string()
  .max(200_000)
  .transform((value, ctx) => {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Menu items are not valid JSON' });
      return z.NEVER;
    }
  })
  .pipe(z.array(menuItemSchema).max(60));

export const menuFormSchema = z.object({
  name: requiredTrimmed(120, 'Name'),
  description: optionalTrimmed(300),
  items: menuItemsJson
});

export const menuCreateSchema = z.object({
  id: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, 'Use 2-40 lowercase letters, numbers or dashes'),
  name: requiredTrimmed(120, 'Name'),
  description: optionalTrimmed(300)
});

export const officeFormSchema = z.object({
  id: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,40}$/, 'Use 2-40 lowercase letters, numbers or dashes'),
  country: requiredTrimmed(80, 'Country'),
  role: optionalTrimmed(120),
  address: optionalTrimmed(300),
  poBox: optionalTrimmed(80),
  phones: lines(8, 40),
  fax: optionalTrimmed(40),
  emails: lines(4, 254).pipe(z.array(z.email('Each email line must be a valid address'))),
  mapQuery: optionalTrimmed(200),
  isPrimary: checkbox,
  sort: intField(0, 10_000)
});

export const settingsFormSchema = z.object({
  siteName: requiredTrimmed(120, 'Site name'),
  siteNameEn: optionalTrimmed(120),
  tagline: optionalTrimmed(200),
  taglineEn: optionalTrimmed(200),
  description: optionalTrimmed(400),
  descriptionEn: optionalTrimmed(400),
  logo: imagePath,
  favicon: imagePath,
  contactEmail: z
    .string()
    .trim()
    .optional()
    .transform((value) => value ?? '')
    .refine((value) => value === '' || z.email().safeParse(value).success, { message: 'Enter a valid email address' }),
  contactPhone: optionalTrimmed(40),
  contactPhoneAlt: optionalTrimmed(40),
  whatsappNumber: optionalTrimmed(40).refine((value) => {
    if (value === '') {
      return true;
    }
    if (!/^\+?[0-9][0-9\s().-]*$/.test(value)) {
      return false;
    }
    const digits = value.replace(/\D/g, '').replace(/^00/, '');
    return digits.length >= 8 && digits.length <= 15;
  }, { message: 'Enter a WhatsApp number with country code, for example +965 2227 2270' }),
  brochureUrl: linkUrl,
  footerText: optionalTrimmed(400),
  footerTextEn: optionalTrimmed(400),
  copyright: optionalTrimmed(200),
  hours: optionalTrimmed(400),
  hoursEn: optionalTrimmed(400),
  deliveryNote: optionalTrimmed(200),
  deliveryNoteEn: optionalTrimmed(200),
  mapsUrl: httpsUrl,
  inquiryTopics: lines(12, 80).pipe(z.array(z.string()).min(1, 'Add at least one inquiry topic')),
  themeColor: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || '#641117')
    .refine((value) => /^#[0-9a-f]{6}$/i.test(value), { message: 'Use a hex colour such as #641117' }),
  socialFacebook: httpsUrl,
  socialInstagram: httpsUrl,
  socialTiktok: httpsUrl,
  socialMaps: httpsUrl,
  thankYouMessage: requiredTrimmed(400, 'Thank-you message'),
  seoDefaultTitle: optionalTrimmed(200),
  seoDefaultDescription: optionalTrimmed(400),
  seoDefaultKeywords: optionalTrimmed(500),
  seoDefaultImage: imagePath
});

const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(200)
  .refine((value) => /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value), {
    message: 'Password needs upper and lower case letters and a number'
  });

const optionalPassword = z
  .string()
  .optional()
  .transform((value) => value ?? '')
  .pipe(z.union([z.literal(''), passwordSchema]));

export const userCreateSchema = z
  .object({
    name: requiredTrimmed(120, 'Name'),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
    role: userRoleSchema,
    active: checkbox,
    password: passwordSchema,
    confirmPassword: z.string()
  })
  .refine((value) => value.password === value.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export const userUpdateSchema = z
  .object({
    name: requiredTrimmed(120, 'Name'),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
    role: userRoleSchema,
    active: checkbox,
    password: optionalPassword,
    confirmPassword: z.string().optional().transform((value) => value ?? '')
  })
  .refine((value) => value.password === value.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export const profileSchema = z
  .object({
    name: requiredTrimmed(120, 'Name'),
    currentPassword: z.string().max(200).optional().transform((value) => value ?? ''),
    password: optionalPassword,
    confirmPassword: z.string().optional().transform((value) => value ?? '')
  })
  .refine((value) => value.password === value.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })
  .refine((value) => value.password === '' || value.currentPassword.length > 0, {
    message: 'Enter your current password to set a new one',
    path: ['currentPassword']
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
  pageKey: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => value ?? 'generic'),
  pageId: z
    .string()
    .trim()
    .regex(/^\d{1,10}$/)
    .optional()
});

export const uploadImageBodySchema = z.object({
  pageKey: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => value ?? 'generic')
});

const menuKey = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{1,79}$/, 'Use lowercase letters, numbers, dashes or underscores');

export const foodMenuCategoryFormSchema = z.object({
  key: menuKey,
  nameAr: requiredTrimmed(120, 'Arabic name'),
  nameEn: optionalTrimmed(120),
  image: imagePath,
  removeImage: checkbox,
  published: checkbox,
  sort: intField(0, 10_000)
});

const variantRowSchema = z.object({
  label: optionalTrimmed(40),
  labelEn: optionalTrimmed(40),
  price: optionalTrimmed(40)
});

export const foodMenuItemFormSchema = z.object({
  categoryId: intField(1, 1_000_000),
  nameAr: requiredTrimmed(160, 'Arabic name'),
  nameEn: optionalTrimmed(160),
  descriptionAr: optionalTrimmed(400),
  descriptionEn: optionalTrimmed(400),
  price: optionalTrimmed(40),
  variants: rows(variantRowSchema, 8),
  image: imagePath,
  removeImage: checkbox,
  published: checkbox,
  sort: intField(0, 10_000)
});
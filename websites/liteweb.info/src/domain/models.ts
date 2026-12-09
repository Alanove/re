import { z } from 'zod';

const localOrRemoteUrl = z.string().max(2048);
const isoDate = z.string().datetime();

export const localizedStringSchema = z.object({
  en: z.string(),
  ar: z.string().default('')
});
export type LocalizedString = z.infer<typeof localizedStringSchema>;

export const emptyLocalized = (): LocalizedString => ({ en: '', ar: '' });

export const pageStatusSchema = z.enum(['published', 'draft']);
export const pageKindSchema = z.enum(['page', 'section', 'contact', 'project', 'footer']);

export const pageSchema = z.object({
  id: z.number().int().positive(),
  key: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/),
  parentId: z.number().int().positive().nullable(),
  slug: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/),
  title: localizedStringSchema,
  header: localizedStringSchema,
  summary: localizedStringSchema,
  content: localizedStringSchema,
  status: pageStatusSchema,
  kind: pageKindSchema,
  sort: z.number().int(),
  icon: z.string().max(60).default(''),
  heroImage: localOrRemoteUrl.default(''),
  heroVideo: localOrRemoteUrl.default(''),
  seo: z.object({
    title: localizedStringSchema,
    description: localizedStringSchema,
    keywords: localizedStringSchema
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
  caption: localizedStringSchema,
  src: localOrRemoteUrl,
  width: z.number().int().nonnegative().nullable(),
  height: z.number().int().nonnegative().nullable(),
  createdAt: isoDate
});
export type PageImage = z.infer<typeof pageImageSchema>;
export const pageImagesFileSchema = z.array(pageImageSchema);

export interface MenuItem {
  id: string;
  title: LocalizedString;
  url: string;
  pageId: number | null;
  sort: number;
  active: boolean;
  children: MenuItem[];
}
export const menuItemSchema: z.ZodType<MenuItem> = z.lazy(() =>
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    title: localizedStringSchema,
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

export const localizedLinkSchema = z.object({
  label: localizedStringSchema,
  url: z.string().max(500)
});
export type LocalizedLink = z.infer<typeof localizedLinkSchema>;

export const HERO_SLIDES_MAX = 6;
export const HOME_STATS_MAX = 8;
export const HOME_CARDS_MAX = 12;

export const heroSlideSchema = z.object({
  title: localizedStringSchema,
  text: localizedStringSchema,
  image: localOrRemoteUrl.default(''),
  primaryCta: localizedLinkSchema,
  secondaryCta: localizedLinkSchema
});
export type HeroSlide = z.infer<typeof heroSlideSchema>;

export const homeSchema = z.object({
  hero: z.object({
    enabled: z.boolean(),
    eyebrow: localizedStringSchema,
    slides: z.array(heroSlideSchema).max(HERO_SLIDES_MAX)
  }),
  stats: z.object({
    enabled: z.boolean(),
    items: z
      .array(
        z.object({
          value: localizedStringSchema,
          label: localizedStringSchema
        })
      )
      .max(HOME_STATS_MAX)
  }),
  products: z.object({
    enabled: z.boolean(),
    eyebrow: localizedStringSchema,
    title: localizedStringSchema,
    lead: localizedStringSchema,
    cards: z
      .array(
        z.object({
          title: localizedStringSchema,
          text: localizedStringSchema,
          href: z.string().max(500),
          icon: z.string().max(60)
        })
      )
      .max(HOME_CARDS_MAX)
  }),
  about: z.object({
    enabled: z.boolean(),
    title: localizedStringSchema,
    lead: localizedStringSchema,
    text: localizedStringSchema,
    image: localOrRemoteUrl.default(''),
    cta: localizedLinkSchema
  }),
  cta: z.object({
    enabled: z.boolean(),
    title: localizedStringSchema,
    text: localizedStringSchema,
    primary: localizedLinkSchema,
    secondary: localizedLinkSchema
  }),
  why: z
    .object({
      enabled: z.boolean().default(true),
      title: localizedStringSchema,
      lead: localizedStringSchema,
      checks: z.array(localizedStringSchema).max(8).default([]),
      whoTitle: localizedStringSchema,
      whoText: localizedStringSchema,
      howTitle: localizedStringSchema,
      howText: localizedStringSchema
    })
    .optional(),
  process: z
    .object({
      enabled: z.boolean().default(true),
      title: localizedStringSchema,
      lead: localizedStringSchema,
      steps: z
        .array(
          z.object({
            num: z.string().max(8),
            title: localizedStringSchema,
            text: localizedStringSchema
          })
        )
        .max(8)
        .default([])
    })
    .optional(),
  selected: z
    .object({
      enabled: z.boolean().default(true),
      title: localizedStringSchema,
      lead: localizedStringSchema,
      viewAll: localizedStringSchema,
      cases: z
        .array(
          z.object({
            href: z.string().max(500),
            image: localOrRemoteUrl,
            alt: localizedStringSchema,
            tag: localizedStringSchema,
            title: localizedStringSchema,
            text: localizedStringSchema
          })
        )
        .max(6)
        .default([])
    })
    .optional(),
  faq: z
    .object({
      enabled: z.boolean().default(true),
      title: localizedStringSchema,
      items: z
        .array(
          z.object({
            q: localizedStringSchema,
            a: localizedStringSchema
          })
        )
        .max(20)
        .default([])
    })
    .optional(),
  exploreProducts: localizedStringSchema.optional(),
  updatedAt: isoDate
});
export type Home = z.infer<typeof homeSchema>;
export const homeSectionKeys = ['hero', 'stats', 'products', 'about', 'cta'] as const;
export type HomeSectionKey = (typeof homeSectionKeys)[number];

export const blogPostSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  status: z.enum(['published', 'draft']).default('draft'),
  dateIso: z.string(),
  date: localizedStringSchema,
  readMinutes: z.number().int().nonnegative().optional(),
  category: localizedStringSchema,
  title: localizedStringSchema,
  pageTitle: localizedStringSchema,
  description: localizedStringSchema,
  excerpt: localizedStringSchema,
  imageAlt: localizedStringSchema,
  heroImage: z.string().optional(),
  portfolioId: z.string().optional(),
  visitUrl: z.string().optional(),
  visitLabel: localizedStringSchema.optional(),
  intro: localizedStringSchema,
  content: localizedStringSchema.optional()
});
export type BlogPost = z.infer<typeof blogPostSchema>;

export const blogFileSchema = z.object({
  index: z.record(z.string(), localizedStringSchema).default({}),
  posts: z.array(blogPostSchema).default([])
});
export type BlogFile = z.infer<typeof blogFileSchema>;

export const portfolioSiteSchema = z.object({
  id: z.string().min(1),
  url: z.string().url(),
  category: z.string().min(1),
  image: z.string().optional(),
  name: localizedStringSchema,
  description: localizedStringSchema,
  blogSlug: z.string().nullable().optional(),
  status: z.enum(['published', 'draft']).default('published')
});
export type PortfolioSite = z.infer<typeof portfolioSiteSchema>;

export const portfolioFileSchema = z.object({
  categories: z
    .array(
      z.object({
        id: z.string(),
        label: localizedStringSchema
      })
    )
    .default([]),
  sites: z.array(portfolioSiteSchema).default([]),
  ui: z.record(z.string(), localizedStringSchema).default({})
});
export type PortfolioFile = z.infer<typeof portfolioFileSchema>;

export const settingsSchema = z
  .object({
    siteName: z.string().min(1),
    siteUrl: z.string().url().optional(),
    publicEmail: z.string(),
    phone: z.string().optional(),
    whatsapp: z.string().optional(),
    analyticsId: z.string().optional(),
    logo: z.string().optional(),
    favicon: z.string().optional(),
    seoImage: z.string().optional(),
    brochureUrl: z.string().optional(),
    social: z
      .object({
        facebook: z.string().optional(),
        x: z.string().optional(),
        instagram: z.string().optional()
      })
      .optional(),
    seo: z
      .object({
        defaultTitle: localizedStringSchema.optional(),
        defaultDescription: localizedStringSchema.optional()
      })
      .optional(),
    themeColor: z.string().optional(),
    updatedAt: z.string().datetime().optional()
  })
  .passthrough();
export type Settings = z.infer<typeof settingsSchema>;

export const redirectSchema = z.object({
  from: z.string().startsWith('/').max(500),
  to: z.string().startsWith('/').max(500)
});
export type Redirect = z.infer<typeof redirectSchema>;
export const redirectsFileSchema = z.array(redirectSchema);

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
  form: z.enum(['contact', 'project']).default('contact'),
  name: z.string().min(1).max(120),
  email: z.email(),
  company: z.string().max(160).default(''),
  phone: z.string().max(40).default(''),
  subject: z.string().max(200).default(''),
  projectType: z.string().max(120).default(''),
  timeline: z.string().max(120).default(''),
  message: z.string().min(1).max(20_000),
  locale: z.string().max(8).default('en'),
  ip: z.string().max(64),
  userAgent: z.string().max(400),
  emailed: z.boolean(),
  read: z.boolean(),
  createdAt: isoDate
});
export type Submission = z.infer<typeof submissionSchema>;
export const submissionsFileSchema = z.array(submissionSchema);

export type LocaleCode = 'en' | 'ar';

export function pickLocalized(value: LocalizedString | undefined, locale: LocaleCode): string {
  if (!value) return '';
  return locale === 'ar' ? value.ar || value.en : value.en;
}

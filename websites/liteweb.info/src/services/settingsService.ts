import type { Settings } from '../domain/models.js';
import { settingsRepository } from '../repositories/settingsRepository.js';
import type { settingsFormSchema } from '../schemas/adminSchemas.js';
import type { z } from 'zod';

type SettingsInput = z.infer<typeof settingsFormSchema>;

export function whatsappChatUrl(number: string, greeting = ''): string {
  const digits = number.replace(/\D/g, '').replace(/^00/, '');
  if (digits.length < 8 || digits.length > 15) return '';
  return greeting ? `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}` : `https://wa.me/${digits}`;
}

export function pickLocalized(value: { en: string; ar?: string } | undefined, locale: 'en' | 'ar'): string {
  if (!value) return '';
  return locale === 'ar' ? value.ar || value.en : value.en;
}

export class SettingsService {
  public async get(): Promise<Settings> {
    return settingsRepository.get();
  }

  public async update(input: SettingsInput & {
    logo?: string;
    favicon?: string;
    seoImage?: string;
    brochureUrl?: string;
  }): Promise<Settings> {
    const current = await settingsRepository.get();
    const next: Settings = {
      ...current,
      siteName: input.siteName,
      siteUrl: input.siteUrl || current.siteUrl,
      publicEmail: input.publicEmail,
      phone: input.phone,
      whatsapp: input.whatsapp,
      analyticsId: input.analyticsId || current.analyticsId,
      themeColor: input.themeColor,
      logo: input.logo ?? current.logo,
      favicon: input.favicon ?? current.favicon,
      seoImage: input.seoImage ?? current.seoImage,
      brochureUrl: input.brochureUrl ?? current.brochureUrl,
      social: {
        facebook: input.socialFacebook,
        x: input.socialX,
        instagram: input.socialInstagram
      },
      seo: {
        defaultTitle: {
          en: input.seo?.defaultTitle?.en ?? pickLocalized(current.seo?.defaultTitle, 'en'),
          ar: input.seo?.defaultTitle?.ar ?? pickLocalized(current.seo?.defaultTitle, 'ar')
        },
        defaultDescription: {
          en: input.seo?.defaultDescription?.en ?? pickLocalized(current.seo?.defaultDescription, 'en'),
          ar: input.seo?.defaultDescription?.ar ?? pickLocalized(current.seo?.defaultDescription, 'ar')
        }
      }
    };
    return settingsRepository.save(next);
  }
}

export const settingsService = new SettingsService();

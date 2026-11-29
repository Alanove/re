import { z } from 'zod';

export const CAPTCHA_SCOPES = [
  'admin-login',
  'customer-login',
  'customer-register',
  'customer-forgot-password',
  'contact',
  'newsletter',
  'product-review'
] as const;

export type CaptchaScope = (typeof CAPTCHA_SCOPES)[number];

export const captchaChallengeQuerySchema = z.object({
  scope: z.enum(CAPTCHA_SCOPES)
});

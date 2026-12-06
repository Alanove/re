export const CAPTCHA_SCOPES = [
  'admin-login',
  'customer-login',
  'customer-register',
  'customer-forgot-password',
  'contact',
  'newsletter',
  'product-review',
  'chat'
] as const;

export type CaptchaScope = (typeof CAPTCHA_SCOPES)[number];

export function isCaptchaScope(value: unknown): value is CaptchaScope {
  return typeof value === 'string' && (CAPTCHA_SCOPES as readonly string[]).includes(value);
}

import crypto from 'node:crypto';
import 'dotenv/config';
import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((value) => value === 'true' || value === '1');

const baseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).optional(),
  PUBLIC_BASE_URL: z.url().optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  CAPTCHA_SECRET: z.string().min(32).optional(),
  CAPTCHA_DIFFICULTY: z.coerce.number().int().min(1_000).max(10_000_000).default(100_000),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  SITE_URL: z.string().optional(),
  PUBLIC_EMAIL: z.string().optional(),
  PHONE: z.string().optional(),
  WHATSAPP: z.string().optional(),
  MAIL_FROM: z.string().optional().default(''),
  MAIL_FROM_NAME: z.string().optional().default('LiteWeb'),
  MAIL_TO: z.string().optional().default(''),
  MAIL_PROVIDER: z.enum(['brevo', 'gmail']).optional().default('brevo'),
  MAIL_DRY_RUN: booleanString,
  BREVO_SMTP_HOST: z.string().optional().default('smtp-relay.brevo.com'),
  BREVO_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  BREVO_SMTP_USER: z.string().optional().default(''),
  BREVO_SMTP_KEY: z.string().optional().default(''),
  GMAIL_USER: z.string().optional().default(''),
  GMAIL_APP_PASSWORD: z.string().optional().default(''),
  RECAPTCHA_SITE_KEY: z.string().optional().default(''),
  RECAPTCHA_SECRET_KEY: z.string().optional().default(''),
  RECAPTCHA_MIN_SCORE: z.coerce.number().min(0).max(1).default(0.5),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: booleanString,
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SHARP_CONCURRENCY: z.coerce.number().int().min(0).max(16).default(1),
  SHARP_CACHE_MB: z.coerce.number().int().min(0).max(1024).default(0)
});

export type Env = z.infer<typeof baseEnvSchema> & {
  SESSION_SECRET: string;
  CAPTCHA_SECRET: string;
};

function devFallbackSecret(label: string): string {
  return crypto.createHash('sha256').update(`liteweb-dev-${label}-${process.cwd()}`).digest('hex');
}

function parseEnv(): Env {
  const parsed = baseEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const data = parsed.data;
  const isProduction = data.NODE_ENV === 'production';
  let sessionSecret = data.SESSION_SECRET;
  let captchaSecret = data.CAPTCHA_SECRET;
  if (!sessionSecret) {
    if (isProduction) throw new Error('SESSION_SECRET must be at least 32 characters in production');
    sessionSecret = devFallbackSecret('session');
  }
  if (!captchaSecret) {
    if (isProduction) throw new Error('CAPTCHA_SECRET must be at least 32 characters in production');
    captchaSecret = devFallbackSecret('captcha');
  }
  return { ...data, SESSION_SECRET: sessionSecret, CAPTCHA_SECRET: captchaSecret };
}

export const env = parseEnv();
export const isProduction = env.NODE_ENV === 'production';
export const isDevelopment = env.NODE_ENV === 'development';

const devCredentialSchema = z.object({
  ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
  ADMIN_PASSWORD: z.string().min(1)
});

function readDevLoginCredentials(): { email: string; password: string } | null {
  if (!isDevelopment) return null;
  const parsed = devCredentialSchema.safeParse(process.env);
  if (!parsed.success) return null;
  return { email: parsed.data.ADMIN_EMAIL, password: parsed.data.ADMIN_PASSWORD };
}

export const devLoginCredentials = readDevLoginCredentials();

export function resolvedSmtp(): { host: string; port: number; secure: boolean; user: string; pass: string } {
  if (env.MAIL_PROVIDER === 'gmail') {
    return {
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      user: env.GMAIL_USER,
      pass: env.GMAIL_APP_PASSWORD.replace(/\s+/g, '')
    };
  }
  if (env.SMTP_HOST) {
    return {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: Boolean(env.SMTP_SECURE),
      user: env.SMTP_USER,
      pass: env.SMTP_PASS
    };
  }
  return {
    host: env.BREVO_SMTP_HOST,
    port: env.BREVO_SMTP_PORT,
    secure: false,
    user: env.BREVO_SMTP_USER,
    pass: env.BREVO_SMTP_KEY
  };
}
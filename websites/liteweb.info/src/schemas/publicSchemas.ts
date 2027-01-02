import { z } from 'zod';
import { captchaField } from './captchaSchemas.js';
import { optionalTrimmed, requiredTrimmed } from './formHelpers.js';

const baseFormSchema = z.object({
  name: requiredTrimmed(120, 'Name'),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  company: optionalTrimmed(160),
  phone: optionalTrimmed(40),
  message: requiredTrimmed(20_000, 'Message'),
  website: optionalTrimmed(200),
  _gotcha: optionalTrimmed(200),
  locale: z.enum(['en', 'ar']).default('en'),
  'g-recaptcha-response': optionalTrimmed(4000),
  recaptchaToken: optionalTrimmed(4000)
});

export const contactFormSchema = baseFormSchema.extend({
  form: z.literal('contact').default('contact'),
  subject: optionalTrimmed(200),
  captcha: captchaField.optional()
});

export const projectFormSchema = baseFormSchema.extend({
  form: z.literal('project'),
  project_type: requiredTrimmed(120, 'Project type'),
  timeline: requiredTrimmed(120, 'Timeline'),
  company: requiredTrimmed(160, 'Company'),
  captcha: captchaField.optional()
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
export type ProjectFormInput = z.infer<typeof projectFormSchema>;
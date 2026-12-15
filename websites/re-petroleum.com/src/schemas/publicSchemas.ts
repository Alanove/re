import { z } from 'zod';
import { captchaField } from './captchaSchemas.js';
import { checkbox, optionalTrimmed, requiredTrimmed } from './formHelpers.js';

export const contactFormSchema = z.object({
  name: requiredTrimmed(120, 'Full name').refine((value) => value.length >= 2, { message: 'Full name must be at least 2 characters' }),
  email: z
    .string({ error: 'Work email is required' })
    .trim()
    .toLowerCase()
    .min(1, 'Work email is required')
    .pipe(z.email('Enter a valid email address')),
  company: optionalTrimmed(160),
  phone: optionalTrimmed(40).refine((value) => value === '' || /^[+()\d\s.-]{6,40}$/.test(value), {
    message: 'Enter a valid phone number'
  }),
  topic: requiredTrimmed(80, 'Service inquiry'),
  message: z
    .string({ error: 'Message is required' })
    .trim()
    .min(10, 'Message must be at least 10 characters')
    .max(5000, 'Message must be 5000 characters or fewer'),
  website: optionalTrimmed(200),
  captcha: captchaField
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;

export const jobApplicationSchema = z.object({
  jobTitle: requiredTrimmed(200, 'Role'),
  name: requiredTrimmed(120, 'Full name').refine((value) => value.length >= 2, { message: 'Full name must be at least 2 characters' }),
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .pipe(z.email('Enter a valid email address')),
  phone: optionalTrimmed(40).refine((value) => value === '' || /^[+()\d\s.-]{6,40}$/.test(value), {
    message: 'Enter a valid phone number'
  }),
  yearsExperience: requiredTrimmed(40, 'Years of experience'),
  expertise: requiredTrimmed(300, 'Area of expertise'),
  certifications: optionalTrimmed(500),
  coverLetter: z
    .string({ error: 'Cover letter is required' })
    .trim()
    .min(20, 'Cover letter must be at least 20 characters')
    .max(8000, 'Cover letter must be 8000 characters or fewer'),
  consent: checkbox.refine((value) => value === true, {
    message: 'Confirm that we may store your application encrypted for 30 days'
  }),
  website: optionalTrimmed(200),
  captcha: captchaField
});

export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;

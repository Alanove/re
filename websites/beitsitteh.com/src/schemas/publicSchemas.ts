import { z } from 'zod';
import { captchaField } from './captchaSchemas.js';
import { optionalTrimmed } from './formHelpers.js';

export const contactFormSchema = z.object({
  captcha: captchaField,
  name: z
    .string({ error: 'الاسم مطلوب' })
    .trim()
    .min(1, 'الاسم مطلوب')
    .max(120, 'الاسم يجب ألا يتجاوز 120 حرفاً')
    .refine((value) => value.length >= 2, { message: 'الاسم يجب أن يكون حرفين على الأقل' }),
  email: z
    .string({ error: 'البريد الإلكتروني مطلوب' })
    .trim()
    .toLowerCase()
    .min(1, 'البريد الإلكتروني مطلوب')
    .pipe(z.email('أدخل بريداً إلكترونياً صالحاً')),
  company: optionalTrimmed(160),
  phone: optionalTrimmed(40).refine((value) => value === '' || /^[+()\d\s.-]{6,40}$/.test(value), {
    message: 'أدخل رقم هاتف صالحاً'
  }),
  topic: z.string({ error: 'الموضوع مطلوب' }).trim().min(1, 'الموضوع مطلوب').max(80, 'الموضوع يجب ألا يتجاوز 80 حرفاً'),
  message: z
    .string({ error: 'الرسالة مطلوبة' })
    .trim()
    .min(10, 'الرسالة يجب أن تكون 10 أحرف على الأقل')
    .max(5000, 'الرسالة يجب ألا تتجاوز 5000 حرف'),
  website: optionalTrimmed(200)
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
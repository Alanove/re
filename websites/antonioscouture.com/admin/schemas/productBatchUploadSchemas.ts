import { z } from 'zod';

const requiredCategoryId = z
  .union([z.string(), z.number()])
  .transform((value) => {
    const parsed = typeof value === 'number' ? value : parseInt(String(value), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  })
  .refine((value): value is number => typeof value === 'number' && value > 0, {
    message: 'Please choose a collection.'
  });

export const productBatchUploadBodySchema = z.object({
  category_id: requiredCategoryId,
  _csrf: z.string().min(1)
});

export type ProductBatchUploadBody = z.infer<typeof productBatchUploadBodySchema>;

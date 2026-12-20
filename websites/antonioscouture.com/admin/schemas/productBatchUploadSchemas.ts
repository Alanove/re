import { z } from 'zod';

const optionalCategoryId = z
  .union([z.string(), z.number(), z.undefined(), z.null()])
  .transform((value) => {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }
    const parsed = typeof value === 'number' ? value : parseInt(String(value), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  });

export const productBatchUploadBodySchema = z.object({
  category_id: optionalCategoryId,
  _csrf: z.string().min(1)
});

export type ProductBatchUploadBody = z.infer<typeof productBatchUploadBodySchema>;

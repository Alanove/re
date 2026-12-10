import type { Request, Response } from 'express';
import { inquiriesListQuerySchema, uuidParamSchema } from '../../schemas/adminSchemas.js';
import { contactService } from '../../services/contactService.js';
import { params, render } from './helpers.js';

const emptyFilters = { q: '', topic: '', from: '', to: '', page: 1 as const };

export class InquiriesAdminController {
  public static async list(req: Request, res: Response): Promise<void> {
    const parsed = inquiriesListQuerySchema.safeParse(req.query);
    const query = parsed.success ? parsed.data : emptyFilters;
    const result = await contactService.listFiltered(
      { q: query.q, topic: query.topic, from: query.from, to: query.to },
      query.page
    );
    render(res, 'inquiries/list', {
      pageTitle: 'Inquiries',
      inquiries: result.inquiries,
      total: result.total,
      page: result.page,
      pages: result.pages,
      pageSize: result.pageSize,
      filters: result.filters,
      dateRangeInvalid: result.dateRangeInvalid,
      topics: result.topics,
      hasFilters: result.hasFilters
    });
  }

  public static async show(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    const inquiry = await contactService.get(id);
    render(res, 'inquiries/show', { pageTitle: `Inquiry from ${inquiry.name}`, inquiry });
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    await contactService.delete(id);
    res.json({ success: true, message: 'Inquiry deleted.' });
  }
}

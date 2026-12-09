import type { Request, Response } from 'express';
import { inquiriesQuerySchema, uuidParamSchema } from '../../schemas/adminSchemas.js';
import { contactService, describePledge } from '../../services/contactService.js';
import { params, render } from './helpers.js';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'contact', label: 'Messages' },
  { value: 'donation', label: 'Donation pledges' }
] as const;

const emptyQuery = { type: undefined, q: '', topic: '', from: '', to: '', page: 1 as const };

export class InquiriesAdminController {
  public static async list(req: Request, res: Response): Promise<void> {
    const parsed = inquiriesQuerySchema.safeParse(req.query);
    const query = parsed.success ? parsed.data : emptyQuery;
    const type = query.type ?? null;
    const result = await contactService.listFiltered(
      { q: query.q, topic: query.topic, from: query.from, to: query.to, type },
      query.page
    );
    render(res, 'inquiries/list', {
      pageTitle: type === 'donation' ? 'Donation pledges' : 'Inquiries',
      inquiries: result.inquiries.map((item) => ({ ...item, pledge: item.donation ? describePledge(item.donation) : '' })),
      total: result.total,
      page: result.page,
      pages: result.pages,
      pageSize: result.pageSize,
      filters: result.filters,
      dateRangeInvalid: result.dateRangeInvalid,
      topics: result.topics,
      hasFilters: result.hasFilters,
      typeFilters: FILTERS,
      activeType: type ?? ''
    });
  }

  public static async show(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    const inquiry = await contactService.get(id);
    render(res, 'inquiries/show', {
      pageTitle: inquiry.type === 'donation' ? `Pledge from ${inquiry.name}` : `Inquiry from ${inquiry.name}`,
      inquiry,
      pledge: inquiry.donation ? describePledge(inquiry.donation) : ''
    });
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    await contactService.delete(id);
    res.json({ success: true, message: 'Inquiry deleted.' });
  }
}

import type { Request, Response } from 'express';
import { applicationsListQuerySchema, uuidParamSchema } from '../../schemas/adminSchemas.js';
import { applicationsService } from '../../services/applicationsService.js';
import { params, render } from './helpers.js';

export class ApplicationsAdminController {
  public static async list(req: Request, res: Response): Promise<void> {
    const parsed = applicationsListQuerySchema.safeParse(req.query);
    const page = parsed.success ? parsed.data.page : 1;
    const result = await applicationsService.list(page);
    render(res, 'applications/list', {
      pageTitle: 'Applications',
      applications: result.applications,
      total: result.total,
      page: result.page,
      pages: result.pages,
      pageSize: result.pageSize
    });
  }

  public static async show(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    const application = await applicationsService.get(id);
    render(res, 'applications/show', {
      pageTitle: `Application from ${application.payload.name}`,
      application
    });
  }

  public static async downloadCv(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    const cv = await applicationsService.getCv(id);
    const safeName = cv.originalName.replace(/[^\w.\- ()[\]]+/g, '_') || 'cv.pdf';
    res.setHeader('Content-Type', cv.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(cv.buffer);
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const { id } = params(uuidParamSchema, req);
    await applicationsService.delete(id);
    res.json({ success: true, message: 'Application deleted.' });
  }
}

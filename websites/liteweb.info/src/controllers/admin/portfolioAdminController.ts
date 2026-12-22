import type { Request, Response } from 'express';
import type { PortfolioSite } from '../../domain/models.js';
import { firstFile } from '../../middleware/upload.js';
import { safeParseFields } from '../../middleware/validate.js';
import { portfolioSiteFormSchema, stringIdParamSchema } from '../../schemas/adminSchemas.js';
import { mediaService } from '../../services/mediaService.js';
import { portfolioService } from '../../services/portfolioService.js';
import { fieldPresent, fieldText, formErrorState, formFields, params, render, setFlash } from './helpers.js';

export class PortfolioAdminController {
  public static async list(_req: Request, res: Response): Promise<void> {
    const sites = await portfolioService.listSites();
    render(res, 'portfolio/list', { pageTitle: 'Portfolio', sites });
  }

  public static createForm(_req: Request, res: Response): void {
    render(res, 'portfolio/edit', { pageTitle: 'New portfolio site', site: emptySite(), errors: {} });
  }

  public static async editForm(req: Request, res: Response): Promise<void> {
    const { id } = params(stringIdParamSchema, req);
    const site = await portfolioService.getSite(id);
    if (!site) {
      res.status(404);
      render(res, 'admin-error', { pageTitle: 'Not found', message: 'Site not found.' });
      return;
    }
    render(res, 'portfolio/edit', { pageTitle: site.id, site, errors: {} });
  }

  public static async save(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(portfolioSiteFormSchema, req.body);
    if (!parsed.ok) {
      render(res, 'portfolio/edit', {
        pageTitle: 'Portfolio site',
        site: { ...emptySite(), ...formFields(req) },
        errors: parsed.fields,
        error: 'Fix the highlighted fields.'
      });
      return;
    }

    let imageUpload: { url: string } | null = null;
    try {
      const existing = await portfolioService.getSite(parsed.data.id);
      const fields = formFields(req);
      let image = fieldText(fields, 'image') || existing?.image || '';
      if (fieldPresent(fields, 'removeImage')) {
        if (image.startsWith('/uploads/')) await mediaService.discard([{ url: image }]);
        image = '';
      }
      const imageFile = firstFile(req, 'imageFile');
      if (imageFile) {
        imageUpload = await mediaService.saveImage(imageFile, `portfolio/${parsed.data.id}`, 'card');
        if (image.startsWith('/uploads/') && image !== imageUpload.url) {
          await mediaService.discard([{ url: image }]);
        }
        image = imageUpload.url;
      }

      const site: PortfolioSite = {
        id: parsed.data.id,
        url: parsed.data.url,
        category: parsed.data.category,
        status: parsed.data.status,
        name: parsed.data.name,
        description: parsed.data.description,
        blogSlug: parsed.data.blogSlug || null
      };
      if (image) site.image = image;
      await portfolioService.saveSite(site);
      setFlash(req, 'success', 'Portfolio entry saved.');
      res.redirect('/admin/portfolio');
    } catch (error) {
      if (imageUpload) await mediaService.discard([imageUpload]);
      const state = formErrorState(error);
      render(res, 'portfolio/edit', {
        pageTitle: 'Portfolio site',
        site: { ...parsed.data, image: fieldText(formFields(req), 'image') },
        errors: state?.fields ?? {},
        error: state?.message ?? 'Save failed.'
      });
    }
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const { id } = params(stringIdParamSchema, req);
    await portfolioService.removeSite(id);
    res.json({ success: true });
  }
}

function emptySite(): PortfolioSite {
  return {
    id: '',
    url: 'https://example.com/',
    category: 'company',
    status: 'draft',
    name: { en: '', ar: '' },
    description: { en: '', ar: '' },
    blogSlug: null
  };
}

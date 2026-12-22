import type { Request, Response } from 'express';
import { firstFile } from '../../middleware/upload.js';
import { safeParseFields } from '../../middleware/validate.js';
import { settingsFormSchema } from '../../schemas/adminSchemas.js';
import { mailService } from '../../services/mailService.js';
import { mediaService } from '../../services/mediaService.js';
import { settingsService } from '../../services/settingsService.js';
import { fieldPresent, fieldText, formErrorState, formFields, render, setFlash } from './helpers.js';

export class SettingsAdminController {
  public static async editForm(_req: Request, res: Response): Promise<void> {
    render(res, 'settings/liteweb-edit', {
      pageTitle: 'Site Settings',
      settings: await settingsService.get(),
      mailConfigured: mailService.isConfigured()
    });
  }

  public static async update(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(settingsFormSchema, req.body);
    if (!parsed.ok) {
      res.status(422);
      render(res, 'settings/liteweb-edit', {
        pageTitle: 'Site Settings',
        settings: { ...(await settingsService.get()), ...formFields(req) },
        mailConfigured: mailService.isConfigured(),
        error: 'Please correct the highlighted fields.',
        errors: parsed.fields
      });
      return;
    }

    const uploads: { url: string }[] = [];
    try {
      const current = await settingsService.get();
      const fields = formFields(req);
      let logo = fieldText(fields, 'logo') || current.logo || '';
      let favicon = fieldText(fields, 'favicon') || current.favicon || '';
      let seoImage = fieldText(fields, 'seoImage') || current.seoImage || '';
      let brochureUrl = fieldText(fields, 'brochureUrl') || current.brochureUrl || '';

      if (fieldPresent(fields, 'removeLogo')) {
        if (logo.startsWith('/uploads/')) await mediaService.discard([{ url: logo }]);
        logo = '';
      }
      if (fieldPresent(fields, 'removeFavicon')) {
        if (favicon.startsWith('/uploads/')) await mediaService.discard([{ url: favicon }]);
        favicon = '';
      }
      if (fieldPresent(fields, 'removeSeoImage')) {
        if (seoImage.startsWith('/uploads/')) await mediaService.discard([{ url: seoImage }]);
        seoImage = '';
      }
      if (fieldPresent(fields, 'removeBrochure')) {
        if (brochureUrl.startsWith('/uploads/')) await mediaService.discard([{ url: brochureUrl }]);
        brochureUrl = '';
      }

      const logoFile = firstFile(req, 'logoFile');
      if (logoFile) {
        const saved = await mediaService.saveImage(logoFile, 'site', 'logo');
        uploads.push(saved);
        if (logo.startsWith('/uploads/') && logo !== saved.url) await mediaService.discard([{ url: logo }]);
        logo = saved.url;
      }

      const faviconFile = firstFile(req, 'faviconFile');
      if (faviconFile) {
        const saved = await mediaService.saveImage(faviconFile, 'site', 'favicon');
        uploads.push(saved);
        if (favicon.startsWith('/uploads/') && favicon !== saved.url) await mediaService.discard([{ url: favicon }]);
        favicon = saved.url;
      }

      const seoImageFile = firstFile(req, 'seoImageFile');
      if (seoImageFile) {
        const saved = await mediaService.saveImage(seoImageFile, 'site', 'social');
        uploads.push(saved);
        if (seoImage.startsWith('/uploads/') && seoImage !== saved.url) await mediaService.discard([{ url: seoImage }]);
        seoImage = saved.url;
      }

      const brochureFile = firstFile(req, 'brochureFile');
      if (brochureFile) {
        const saved = await mediaService.saveDocument(brochureFile, 'site');
        uploads.push(saved);
        if (brochureUrl.startsWith('/uploads/') && brochureUrl !== saved.url) await mediaService.discard([{ url: brochureUrl }]);
        brochureUrl = saved.url;
      }

      await settingsService.update({
        ...parsed.data,
        logo,
        favicon,
        seoImage,
        brochureUrl
      });
      setFlash(req, 'success', 'Settings saved.');
      res.redirect('/admin/site-settings');
    } catch (error) {
      for (const item of uploads) {
        await mediaService.discard([item]);
      }
      const state = formErrorState(error);
      res.status(422);
      render(res, 'settings/liteweb-edit', {
        pageTitle: 'Site Settings',
        settings: { ...(await settingsService.get()), ...formFields(req) },
        mailConfigured: mailService.isConfigured(),
        error: state?.message ?? 'Save failed.',
        errors: state?.fields ?? {}
      });
    }
  }
}

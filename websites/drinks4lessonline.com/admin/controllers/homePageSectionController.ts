import { Request, Response } from 'express';
import { z } from 'zod';
import {
  blogConfigSchema,
  HomePageSectionService,
  mosaicConfigSchema,
  productsConfigSchema,
  salePageSchema,
  SECTION_TYPES,
  sectionLabel,
  SectionType,
  testimonialsConfigSchema
} from '../services/homePageSectionService';
import { HomepageSettingsService, DEFAULT_SALE_TITLE } from '../services/homepageSettingsService';

const sections = HomePageSectionService.getInstance();
const homepageSettings = HomepageSettingsService.getInstance();

const addSchema = z.object({
  type: z.enum(SECTION_TYPES)
});

const reorderSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1)
});

function fieldError(error: z.ZodError): string {
  return error.issues[0]?.message || 'Check the section fields and try again.';
}

export class HomePageSectionController {
  public static async index(req: Request, res: Response): Promise<void> {
    try {
      const list = await sections.list();
      const settings = await homepageSettings.getSettings();
      const t = (res.locals as any).t || ((key: string) => key);
      const hasSlider = list.some((section) => section.type === 'slider');
      res.render('homepage/sections', {
        title: t('homepage.title'),
        pageTitle: t('homepage.title'),
        pageSubtitle: t('homepage.pageSubtitle'),
        sections: list.map((section) => ({ ...section, label: sectionLabel(section) })),
        hasSlider,
        settings,
        success: typeof req.query.success === 'string' ? req.query.success : undefined,
        error: typeof req.query.error === 'string' ? req.query.error : undefined
      });
    } catch (error) {
      console.error('Error rendering homepage sections:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  public static async add(req: Request, res: Response): Promise<void> {
    const parsed = addSchema.safeParse(req.body);
    if (!parsed.success) {
      res.redirect('/admin/homepage?error=' + encodeURIComponent(fieldError(parsed.error)));
      return;
    }
    try {
      const id = await sections.add(parsed.data.type);
      res.redirect(`/admin/homepage/sections/${id}/edit?success=` + encodeURIComponent('Section added'));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not add the section';
      res.redirect('/admin/homepage?error=' + encodeURIComponent(message));
    }
  }

  public static async reorder(req: Request, res: Response): Promise<void> {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: fieldError(parsed.error) });
      return;
    }
    try {
      await sections.reorder(parsed.data.ids);
      res.json({ success: true });
    } catch (error) {
      console.error('Error reordering homepage sections:', error);
      res.status(500).json({ success: false, message: 'Could not save the order' });
    }
  }

  public static async toggle(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    const section = await sections.getById(id);
    if (!section) {
      res.redirect('/admin/homepage?error=' + encodeURIComponent('Section not found'));
      return;
    }
    await sections.setEnabled(id, !section.isEnabled);
    res.redirect('/admin/homepage?success=' + encodeURIComponent(section.isEnabled ? 'Section hidden' : 'Section visible'));
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    await sections.remove(id);
    res.redirect('/admin/homepage?success=' + encodeURIComponent('Section removed'));
  }

  public static async edit(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    const section = await sections.getById(id);
    if (!section) {
      res.redirect('/admin/homepage?error=' + encodeURIComponent('Section not found'));
      return;
    }
    const categoryService = (await import('../../src/services/categoryService')).default;
    const categories = await categoryService.getAllCategories(false);
    const t = (res.locals as any).t || ((key: string) => key);
    res.render('homepage/section-edit', {
      title: sectionLabel(section),
      pageTitle: sectionLabel(section),
      pageSubtitle: t('homepage.title'),
      section,
      categories,
      success: typeof req.query.success === 'string' ? req.query.success : undefined,
      error: typeof req.query.error === 'string' ? req.query.error : undefined
    });
  }

  public static async update(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    const section = await sections.getById(id);
    if (!section) {
      res.redirect('/admin/homepage?error=' + encodeURIComponent('Section not found'));
      return;
    }
    const enabled = req.body.is_enabled === '1' || req.body.is_enabled === 'on';
    const back = `/admin/homepage/sections/${id}/edit`;
    try {
      const config = parseSectionConfig(section.type, req.body);
      await sections.save(id, config, enabled);
      res.redirect(back + '?success=' + encodeURIComponent('Section saved'));
    } catch (error) {
      const message = error instanceof z.ZodError ? fieldError(error) : 'Could not save the section';
      res.redirect(back + '?error=' + encodeURIComponent(message));
    }
  }

  public static async updateSalePage(req: Request, res: Response): Promise<void> {
    const parsed = salePageSchema.safeParse({
      saleTitle: req.body.sale_title,
      saleMetaTitle: req.body.sale_meta_title,
      saleMetaDescription: req.body.sale_meta_description
    });
    if (!parsed.success) {
      res.redirect('/admin/homepage?error=' + encodeURIComponent(fieldError(parsed.error)));
      return;
    }
    await homepageSettings.updateSettings({
      saleTitle: parsed.data.saleTitle || DEFAULT_SALE_TITLE,
      saleMetaTitle: parsed.data.saleMetaTitle,
      saleMetaDescription: parsed.data.saleMetaDescription
    });
    res.redirect('/admin/homepage?success=' + encodeURIComponent('On sale page saved'));
  }
}

function parseSectionConfig(type: SectionType, body: Record<string, unknown>): Record<string, unknown> {
  if (type === 'slider') return {};
  if (type === 'products') {
    return productsConfigSchema.parse({
      eyebrow: body.eyebrow,
      title: body.title,
      buttonLabel: body.button_label,
      buttonLink: body.button_link,
      source: body.source,
      categoryId: body.category_id === '' || body.category_id == null ? null : body.category_id,
      limit: body.limit
    });
  }
  if (type === 'mosaic') {
    const slugs = Array.isArray(body.tile_slug) ? body.tile_slug : [body.tile_slug];
    const labels = Array.isArray(body.tile_label) ? body.tile_label : [body.tile_label];
    return mosaicConfigSchema.parse({
      tiles: slugs.map((slug, index) => ({ slug, label: labels[index] }))
    });
  }
  if (type === 'testimonials') {
    const quotes = Array.isArray(body.quote) ? body.quote : (body.quote == null ? [] : [body.quote]);
    const names = Array.isArray(body.quote_name) ? body.quote_name : (body.quote_name == null ? [] : [body.quote_name]);
    const rows = quotes.map((quote, index) => ({ quote, name: names[index] }))
      .filter((row) => String(row.quote || '').trim() || String(row.name || '').trim());
    return testimonialsConfigSchema.parse({ quotes: rows });
  }
  return blogConfigSchema.parse({
    limit: body.limit,
    continueLabel: body.continue_label
  });
}

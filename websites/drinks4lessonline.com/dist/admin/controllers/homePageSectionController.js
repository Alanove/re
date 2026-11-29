"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.HomePageSectionController = void 0;
const zod_1 = require("zod");
const homePageSectionService_1 = require("../services/homePageSectionService");
const homepageSettingsService_1 = require("../services/homepageSettingsService");
const sections = homePageSectionService_1.HomePageSectionService.getInstance();
const homepageSettings = homepageSettingsService_1.HomepageSettingsService.getInstance();
const addSchema = zod_1.z.object({
    type: zod_1.z.enum(homePageSectionService_1.SECTION_TYPES)
});
const reorderSchema = zod_1.z.object({
    ids: zod_1.z.array(zod_1.z.coerce.number().int().positive()).min(1)
});
function fieldError(error) {
    return error.issues[0]?.message || 'Check the section fields and try again.';
}
class HomePageSectionController {
    static async index(req, res) {
        try {
            const list = await sections.list();
            const settings = await homepageSettings.getSettings();
            const t = res.locals.t || ((key) => key);
            const hasSlider = list.some((section) => section.type === 'slider');
            res.render('homepage/sections', {
                title: t('homepage.title'),
                pageTitle: t('homepage.title'),
                pageSubtitle: t('homepage.pageSubtitle'),
                sections: list.map((section) => ({ ...section, label: (0, homePageSectionService_1.sectionLabel)(section) })),
                hasSlider,
                settings,
                success: typeof req.query.success === 'string' ? req.query.success : undefined,
                error: typeof req.query.error === 'string' ? req.query.error : undefined
            });
        }
        catch (error) {
            console.error('Error rendering homepage sections:', error);
            res.status(500).send('Internal Server Error');
        }
    }
    static async add(req, res) {
        const parsed = addSchema.safeParse(req.body);
        if (!parsed.success) {
            res.redirect('/admin/homepage?error=' + encodeURIComponent(fieldError(parsed.error)));
            return;
        }
        try {
            const id = await sections.add(parsed.data.type);
            res.redirect(`/admin/homepage/sections/${id}/edit?success=` + encodeURIComponent('Section added'));
        }
        catch (error) {
            const message = error instanceof Error ? error.message : 'Could not add the section';
            res.redirect('/admin/homepage?error=' + encodeURIComponent(message));
        }
    }
    static async reorder(req, res) {
        const parsed = reorderSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ success: false, message: fieldError(parsed.error) });
            return;
        }
        try {
            await sections.reorder(parsed.data.ids);
            res.json({ success: true });
        }
        catch (error) {
            console.error('Error reordering homepage sections:', error);
            res.status(500).json({ success: false, message: 'Could not save the order' });
        }
    }
    static async toggle(req, res) {
        const id = Number(req.params.id);
        const section = await sections.getById(id);
        if (!section) {
            res.redirect('/admin/homepage?error=' + encodeURIComponent('Section not found'));
            return;
        }
        await sections.setEnabled(id, !section.isEnabled);
        res.redirect('/admin/homepage?success=' + encodeURIComponent(section.isEnabled ? 'Section hidden' : 'Section visible'));
    }
    static async remove(req, res) {
        const id = Number(req.params.id);
        await sections.remove(id);
        res.redirect('/admin/homepage?success=' + encodeURIComponent('Section removed'));
    }
    static async edit(req, res) {
        const id = Number(req.params.id);
        const section = await sections.getById(id);
        if (!section) {
            res.redirect('/admin/homepage?error=' + encodeURIComponent('Section not found'));
            return;
        }
        const categoryService = (await Promise.resolve().then(() => __importStar(require('../../src/services/categoryService')))).default;
        const categories = await categoryService.getAllCategories(false);
        const t = res.locals.t || ((key) => key);
        res.render('homepage/section-edit', {
            title: (0, homePageSectionService_1.sectionLabel)(section),
            pageTitle: (0, homePageSectionService_1.sectionLabel)(section),
            pageSubtitle: t('homepage.title'),
            section,
            categories,
            success: typeof req.query.success === 'string' ? req.query.success : undefined,
            error: typeof req.query.error === 'string' ? req.query.error : undefined
        });
    }
    static async update(req, res) {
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
        }
        catch (error) {
            const message = error instanceof zod_1.z.ZodError ? fieldError(error) : 'Could not save the section';
            res.redirect(back + '?error=' + encodeURIComponent(message));
        }
    }
    static async updateSalePage(req, res) {
        const parsed = homePageSectionService_1.salePageSchema.safeParse({
            saleTitle: req.body.sale_title,
            saleMetaTitle: req.body.sale_meta_title,
            saleMetaDescription: req.body.sale_meta_description
        });
        if (!parsed.success) {
            res.redirect('/admin/homepage?error=' + encodeURIComponent(fieldError(parsed.error)));
            return;
        }
        await homepageSettings.updateSettings({
            saleTitle: parsed.data.saleTitle || homepageSettingsService_1.DEFAULT_SALE_TITLE,
            saleMetaTitle: parsed.data.saleMetaTitle,
            saleMetaDescription: parsed.data.saleMetaDescription
        });
        res.redirect('/admin/homepage?success=' + encodeURIComponent('On sale page saved'));
    }
}
exports.HomePageSectionController = HomePageSectionController;
function parseSectionConfig(type, body) {
    if (type === 'slider')
        return {};
    if (type === 'products') {
        return homePageSectionService_1.productsConfigSchema.parse({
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
        return homePageSectionService_1.mosaicConfigSchema.parse({
            tiles: slugs.map((slug, index) => ({ slug, label: labels[index] }))
        });
    }
    if (type === 'testimonials') {
        const quotes = Array.isArray(body.quote) ? body.quote : (body.quote == null ? [] : [body.quote]);
        const names = Array.isArray(body.quote_name) ? body.quote_name : (body.quote_name == null ? [] : [body.quote_name]);
        const rows = quotes.map((quote, index) => ({ quote, name: names[index] }))
            .filter((row) => String(row.quote || '').trim() || String(row.name || '').trim());
        return homePageSectionService_1.testimonialsConfigSchema.parse({ quotes: rows });
    }
    return homePageSectionService_1.blogConfigSchema.parse({
        limit: body.limit,
        continueLabel: body.continue_label
    });
}
//# sourceMappingURL=homePageSectionController.js.map
import type { Request, Response } from 'express';
import { loadTransformConfig } from '../config/transform.js';
import type { Settings } from '../domain/models.js';
import { HttpError, NotFoundError } from '../errors/httpError.js';
import { resolveBaseUrl } from '../middleware/siteLocals.js';
import { firstFile } from '../middleware/upload.js';
import { safeParseFields } from '../middleware/validate.js';
import { contactFormSchema, jobApplicationSchema } from '../schemas/publicSchemas.js';
import { applicationsService } from '../services/applicationsService.js';
import { captchaService } from '../services/captchaService.js';
import { contactService } from '../services/contactService.js';
import { homeService } from '../services/homeService.js';
import { jobTitlesFromContent, parseJobListings } from '../services/jobListingsService.js';
import { pagesService, type PageNode } from '../services/pagesService.js';
import { excerpt } from '../services/sanitizeService.js';

interface ContactFormState {
  values: Record<string, string>;
  errors: Record<string, string>;
  sent: boolean;
  message: string;
}

interface JobApplyFormState {
  values: Record<string, string>;
  errors: Record<string, string>;
  sent: boolean;
  message: string;
}

const JOB_PAGE_SLUG = 'job-oportunities';

function emptyForm(sent = false): ContactFormState {
  return { values: {}, errors: {}, sent, message: '' };
}

function emptyJobForm(sent = false): JobApplyFormState {
  return { values: {}, errors: {}, sent, message: '' };
}

function wantsJson(req: Request): boolean {
  return (req.get('accept') ?? '').includes('application/json');
}

function pageSeo(res: Response, page: PageNode): void {
  const settings = res.locals.settings as Settings;
  const seo = res.locals.seo as Record<string, string>;
  res.locals.seo = {
    ...seo,
    title: page.seo.title || `${page.title} | ${settings.siteName}`,
    description: page.seo.description || page.summary || excerpt(page.content, 160) || seo.description,
    keywords: page.seo.keywords || seo.keywords,
    image: page.heroImage || seo.image
  };
}

export class PublicController {
  public static async home(req: Request, res: Response): Promise<void> {
    const home = await homeService.get();
    res.render('home', {
      home,
      bodyClass: 'is-home',
      contactForm: emptyForm(req.query.sent === '1')
    });
  }

  public static async page(req: Request, res: Response): Promise<void> {
    const page = await pagesService.findPublishedByPath(req.path);
    if (!page) {
      const legacy = await PublicController.legacyRedirect(req.path);
      if (legacy) {
        res.redirect(301, legacy);
        return;
      }
      throw new NotFoundError(`No page exists at ${req.path}.`);
    }
    const jobForm =
      page.slug === JOB_PAGE_SLUG && req.query.applied === '1' ? emptyJobForm(true) : emptyJobForm();
    await PublicController.renderPage(res, page, emptyForm(req.query.sent === '1'), jobForm);
  }

  public static async submitContact(req: Request, res: Response): Promise<void> {
    const parsed = safeParseFields(contactFormSchema, req.body);
    if (!parsed.ok) {
      await PublicController.respondWithErrors(req, res, parsed.fields);
      return;
    }
    try {
      captchaService.verify(parsed.data.captcha, 'contact', req.ip ?? '');
      await contactService.submit(parsed.data, { ip: req.ip ?? '', userAgent: req.get('user-agent') ?? '' });
    } catch (error) {
      if (error instanceof HttpError && error.fields) {
        await PublicController.respondWithErrors(req, res, error.fields);
        return;
      }
      throw error;
    }
    const thanks = 'Thank you. Your request has been received and our team will contact you shortly.';
    if (wantsJson(req)) {
      res.json({ success: true, message: thanks });
      return;
    }
    const contactPage = await PublicController.contactPage();
    res.redirect(303, `${contactPage?.url ?? '/'}?sent=1#contact-form`);
  }

  public static async submitJobApplication(req: Request, res: Response): Promise<void> {
    const page = await pagesService.findPublishedByPath(`/${JOB_PAGE_SLUG}`);
    if (!page) {
      throw new NotFoundError('Job Opportunities page is not available.');
    }
    const parsed = safeParseFields(jobApplicationSchema, req.body);
    if (!parsed.ok) {
      await PublicController.respondJobErrors(req, res, page, parsed.fields);
      return;
    }
    try {
      captchaService.verify(parsed.data.captcha, 'job-apply', req.ip ?? '');
      await applicationsService.submit(parsed.data, firstFile(req, 'cv'), jobTitlesFromContent(page.content), {
        ip: req.ip ?? '',
        userAgent: req.get('user-agent') ?? ''
      });
    } catch (error) {
      if (error instanceof HttpError && error.fields) {
        await PublicController.respondJobErrors(req, res, page, error.fields);
        return;
      }
      throw error;
    }
    const thanks = 'Thank you. Your application has been received. We will review it and contact you if there is a match.';
    if (wantsJson(req)) {
      res.json({ success: true, message: thanks });
      return;
    }
    res.redirect(303, `/${JOB_PAGE_SLUG}?applied=1#job-apply`);
  }

  public static async sitemap(req: Request, res: Response): Promise<void> {
    const baseUrl = resolveBaseUrl(req);
    const pages = (await pagesService.getPublishedTree()).flatMap(function flat(node): PageNode[] {
      return [node, ...node.children.flatMap(flat)];
    });
    const urls = ['/', ...pages.map((page) => page.url)];
    const body = urls
      .map((url) => `  <url><loc>${baseUrl}${url === '/' ? '/' : url}</loc></url>`)
      .join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  }

  public static robots(req: Request, res: Response): void {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
  }

  private static async respondWithErrors(req: Request, res: Response, fields: Record<string, string>): Promise<void> {
    const message = 'Please correct the highlighted fields.';
    if (wantsJson(req)) {
      res.status(422).json({ success: false, message, fields });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const key of ['name', 'email', 'company', 'phone', 'topic', 'message']) {
      const value = body[key];
      values[key] = typeof value === 'string' ? value : '';
    }
    res.status(422);
    const state = { values, errors: fields, sent: false, message };
    const page = await PublicController.contactPage();
    if (page) {
      await PublicController.renderPage(res, page, state, emptyJobForm());
      return;
    }
    const home = await homeService.get();
    res.render('home', { home, bodyClass: 'is-home', contactForm: state });
  }

  private static async respondJobErrors(
    req: Request,
    res: Response,
    page: PageNode,
    fields: Record<string, string>
  ): Promise<void> {
    const message = 'Please correct the highlighted fields.';
    if (wantsJson(req)) {
      res.status(422).json({ success: false, message, fields });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const values: Record<string, string> = {};
    for (const key of [
      'jobTitle',
      'name',
      'email',
      'phone',
      'yearsExperience',
      'expertise',
      'certifications',
      'coverLetter',
      'consent'
    ]) {
      const value = body[key];
      values[key] = typeof value === 'string' ? value : Array.isArray(value) ? String(value[0] ?? '') : '';
    }
    res.status(422);
    await PublicController.renderPage(res, page, emptyForm(), {
      values,
      errors: fields,
      sent: false,
      message
    });
  }

  private static async contactPage(): Promise<PageNode | null> {
    const config = await loadTransformConfig();
    return pagesService.findPublishedByKey(config.legacy.contactPageKey);
  }

  private static async renderPage(
    res: Response,
    page: PageNode,
    contactForm: ContactFormState,
    jobApplyForm: JobApplyFormState = emptyJobForm()
  ): Promise<void> {
    const published = await pagesService.inheritHeroForPublish(page);
    pageSeo(res, published);
    const [sectionRoot, gallery] = await Promise.all([pagesService.getSectionRoot(published), pagesService.getPageImages(published.id)]);
    const breadcrumbs = [{ title: 'Home', url: '/' }, ...published.ancestors, { id: published.id, title: published.title, url: published.url }];
    const view = published.kind === 'contact' ? 'contact' : published.kind === 'section' || (published.content.trim() === '' && published.children.length > 0) ? 'section' : 'page';
    const jobs = published.slug === JOB_PAGE_SLUG ? parseJobListings(published.content) : [];
    res.render(view, {
      page: published,
      sectionRoot,
      gallery,
      breadcrumbs,
      contactForm,
      jobApplyForm,
      jobs,
      bodyClass: `is-${view}`
    });
  }

  private static async legacyRedirect(requestPath: string): Promise<string | null> {
    const segments = requestPath.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (!last) {
      return null;
    }
    const page = await pagesService.findPublishedByKey(last.toLowerCase());
    return page && page.url !== requestPath ? page.url : null;
  }
}

import { Request, Response } from 'express';
import { SliderService } from '../../admin/services/sliderService';
import { PagesService as AdminPagesService } from '../../admin/services/pagesService';
import emailService from '../services/emailService';
import { SiteSettingsService } from '../../admin/services/siteSettingsService';
import pagesService from '../services/pagesService';
import encryptionService from '../services/encryptionService';
import { db } from '../config/database';
import { envConfig } from '../config/env.config';
import { verifyTurnstileToken } from '../utils/turnstile';

const sliderService = SliderService.getInstance();
const adminPagesService = AdminPagesService.getInstance();
const siteSettingsService = SiteSettingsService.getInstance();

const LIVE_FEATURED_ORDER = [
  'jw-red-75cl-j-w-black-20cl-free',
  'chivas-regal-12y-old-75cl-40-degree',
  'easy-drink-cosmopolitan-12500-ml',
  'jw-black-75cl-12y-j-w-black-20cl-free',
  'jagermeister-70cl-vol-35',
  'arak-ksara-75cl',
  'black-white-75cl',
  'william-lawsons-whisky-75-cl',
  'ballantines-75cl',
  'bells-original-1-litre',
  'chanceler-121l',
  'arak-brun-70cl',
  'haig-gold-label-old-70-cl',
  'clan-macgregor-1-l',
  'grants-triple-wood-75cl'
];

export const DEFAULT_TESTIMONIALS = [
  { quote: 'Top service w 3endon min kill chi! El talbiyeh kenet sahle, w el delivery 3al waqt. Ra7 del itlob men hon akid!', name: 'Nabil H.' },
  { quote: 'Great prices and super reliable delivery! Highly recommended!', name: 'Jad K.' },
  { quote: 'I recently discovered drinks4lessonline, and I couldn’t be happier! The website is easy to navigate, with a great selection of products and amazing prices. Definitely my go-to for tobacco and beverages.', name: 'Rania R.' },
  { quote: 'Service kan kteer ra2e! Wide selection of tobacco w mashroobat, w el delivery ken serii3.', name: 'Joe M.' },
  { quote: 'Se3r momtaz', name: 'Bassel D.' }
];

export class HomeController {
  /**
   * Render Drinks4Less home page (no legacy Guerra Sports / Russian CMS queries).
   */
  public static async index(req: Request, res: Response): Promise<void> {
    try {
      sliderService.reloadData();
      const slides = await sliderService.getActiveSlides();

      const productService = (await import('../services/productService')).default;
      const categoryService = (await import('../services/categoryService')).default;

      const allCategories = await categoryService.getCategoryTree();
      const shopRootSlugs = ['cigarettes', 'cigars', 'shisha', 'spirits', 'wines', 'gifts'];
      const shopRoots = shopRootSlugs
        .map((slug) => allCategories.find((c: any) => String(c.slug).toLowerCase() === slug))
        .filter(Boolean);

      // Load up to 15 live featured products in exact live carousel order
      const featuredResult = await productService.getProducts({
        is_active: true,
        status: 'published',
        is_featured: true,
        page: 1,
        limit: 20,
        sort_by: 'created_at',
        sort_order: 'DESC'
      });
      const featuredProducts = (featuredResult.products || [])
        .sort((a: any, b: any) => {
          const ai = LIVE_FEATURED_ORDER.indexOf(String(a.slug));
          const bi = LIVE_FEATURED_ORDER.indexOf(String(b.slug));
          return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
        })
        .slice(0, 15);
      await productService.attachColorOptionsForListing(featuredProducts);

      // Load 3 published blog posts for the editorial chess section
      let blogPosts: any[] = [];
      try {
        const blogRes = await adminPagesService.getPagesWithPagination({
          page: 1,
          itemsPerPage: 3,
          status: 'published',
          tag: 'blog'
        });
        blogPosts = blogRes.pages || [];
      } catch {
        blogPosts = [];
      }

      // Load editable homepage testimonials from site settings (fallback to live 5 quotes)
      let testimonials = DEFAULT_TESTIMONIALS;
      try {
        const allSettings: any = await siteSettingsService.getAllSettings();
        if (Array.isArray(allSettings.homepageTestimonials) && allSettings.homepageTestimonials.length > 0) {
          testimonials = allSettings.homepageTestimonials;
        }
      } catch {
        // use defaults
      }

      // Wishlist IDs for logged-in user so heart toggles reflect saved state
      const customerId = (req.session as any).user?.id;
      let wishlistProductIds: number[] = [];
      if (customerId) {
        try {
          const [wRows] = await db.query<{ product_id: number }>(
            'SELECT product_id FROM wishlists WHERE customer_id = ?',
            [customerId]
          );
          wishlistProductIds = wRows.map((r) => Number(r.product_id));
        } catch {
          wishlistProductIds = [];
        }
      }

      res.render('index', {
        slides,
        shopRoots,
        featuredProducts,
        blogPosts,
        testimonials,
        wishlistProductIds
      });
    } catch (error) {
      console.error('Error rendering home page:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * Handle contact form submission
   */
  public static async contactSubmit(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, subject, message, phone } = req.body;
      const errors: string[] = [];

      if (envConfig.turnstileSecretKey) {
        const token = req.body['cf-turnstile-response'];
        const remoteip = typeof req.ip === 'string' ? req.ip : undefined;
        const valid = await verifyTurnstileToken(token, remoteip);
        if (!valid) {
          (req.session as any).contactError = 'Security verification failed. Please try again.';
          (req.session as any).contactForm = req.body;
          return res.redirect('/contact-us');
        }
      }

      if (!name || name.trim().length === 0) errors.push('Name is required');

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) errors.push('Please enter a valid email address');

      const finalSubject = (subject && subject.trim()) ? subject.trim() : 'Website Inquiry';

      if (!message || message.trim().length === 0) errors.push('Message is required');

      if (errors.length > 0) {
        (req.session as any).contactError = errors.join(', ');
        (req.session as any).contactForm = req.body;
        return res.redirect('/contact-us');
      }

      const siteSettings = await siteSettingsService.getAllSettings();
      const siteData = pagesService.getSiteData();
      const adminEmail = emailService.resolveNotificationEmail(siteSettings.contactEmail || siteData.email);
      const reference = `CF-${Date.now().toString().slice(-8)}`;
      const safeName = String(name).replace(/</g, '&lt;');
      const safeMsg = String(message).replace(/</g, '&lt;').replace(/\n/g, '<br>');
      const phoneLine = phone && String(phone).trim()
        ? `<p><strong>Phone:</strong> ${String(phone).trim().replace(/</g, '&lt;')}</p>`
        : '';

      const sent = await emailService.sendEmail({
        to: adminEmail,
        replyTo: email,
        subject: `Contact Form ${reference}: ${finalSubject}`,
        html: `
          <h3>New Contact Form Submission ${reference}</h3>
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${String(email).replace(/</g, '&lt;')}</p>
          ${phoneLine}
          <p><strong>Subject:</strong> ${finalSubject.replace(/</g, '&lt;')}</p>
          <p><strong>Message:</strong></p>
          <p>${safeMsg}</p>
        `
      });
      await emailService.sendEmail({
        to: email,
        subject: `We received your message (${reference}) — Drinks4Less`,
        html: `<p>Thank you ${safeName}. We received your message and will reply shortly.</p><p><strong>Reference:</strong> ${reference}</p><p>${safeMsg}</p>`
      });

      if (!sent) {
        (req.session as any).contactError = 'There was a problem sending your message. Please try again later.';
        (req.session as any).contactForm = req.body;
        return res.redirect('/contact-us');
      }

      (req.session as any).contactSuccess = `Your message has been sent. Reference number: ${reference}. We will get back to you soon.`;
      return res.redirect('/contact-us');
    } catch (error) {
      console.error('Error submitting contact form:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  /**
   * Handle newsletter form submission (footer). Stores email encrypted.
   */
  public static async newsletterSubmit(req: Request, res: Response): Promise<void> {
    const isAjax = req.get('Accept')?.includes('application/json') || (req as any).xhr === true;
    const sendJson = (success: boolean, message: string, status = success ? 200 : 400): void => {
      if (isAjax) {
        res.status(status).json({ success, message });
        return;
      }
      if (success) (req.session as any).newsletterSuccess = message;
      else (req.session as any).newsletterError = message;
      res.redirect(req.headers.referer || '/');
    };

    try {
      if (envConfig.turnstileSecretKey) {
        const token = req.body['cf-turnstile-response'] || req.body?.cf_turnstile_response;
        const remoteip = typeof req.ip === 'string' ? req.ip : undefined;
        const valid = await verifyTurnstileToken(token, remoteip);
        if (!valid) {
          sendJson(false, 'Security verification failed. Please try again.');
          return;
        }
      }

      const email = (req.body?.email || '').trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        sendJson(false, 'Please enter a valid email address.');
        return;
      }

      const { content: contentEncrypted, iv } = encryptionService.encrypt({ email });
      await db.query(
        'INSERT INTO newsletter_subscribers (content_encrypted, iv) VALUES (?, ?)',
        [contentEncrypted, iv]
      );
      sendJson(true, 'Thank you for subscribing!');
      return;
    } catch (error) {
      console.error('Error submitting newsletter:', error);
      sendJson(false, 'Something went wrong. Please try again.', 500);
      return;
    }
  }
}

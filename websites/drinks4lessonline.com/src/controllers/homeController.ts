import { Request, Response } from 'express';
import { HomePageSectionService } from '../../admin/services/homePageSectionService';
import emailService from '../services/emailService';
import { SiteSettingsService } from '../../admin/services/siteSettingsService';
import pagesService from '../services/pagesService';
import encryptionService from '../services/encryptionService';
import { db } from '../config/database';
import { CAPTCHA_FAILED_MESSAGE, captchaService } from '../services/captchaService';

const homePageSectionService = HomePageSectionService.getInstance();
const siteSettingsService = SiteSettingsService.getInstance();

export class HomeController {
  /**
   * Render Drinks4Less home page (no legacy Guerra Sports / Russian CMS queries).
   */
  public static async index(req: Request, res: Response): Promise<void> {
    try {
      const homeSections = await homePageSectionService.resolveForStorefront();
      // First hero image for <head> preload (LCP)
      const slider = (homeSections || []).find((s: any) => s.type === 'slider');
      const firstSlide = slider?.slides?.[0];
      if (firstSlide) {
        const raw = firstSlide.image || '/images/d4l/hero.webp';
        const imgPath = (String(raw).indexOf('http') === 0 || String(raw).charAt(0) === '/')
          ? String(raw)
          : ('/images/slide/' + raw);
        const isBaked = /\/images\/d4l\/hero\.webp/i.test(imgPath);
        const assetV = (res.locals as any).assetVersion || '1';
        (res.locals as any).heroPreloadUrl = imgPath + (isBaked ? `?v=${assetV}` : '');
      }
      // wishlistProductIds already set on res.locals by middleware
      res.render('index', {
        homeSections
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

      const captchaToken = typeof req.body?.captcha === 'string' ? req.body.captcha : '';
      if (!captchaService.isValid(captchaToken, 'contact', typeof req.ip === 'string' ? req.ip : '')) {
        (req.session as any).contactError = CAPTCHA_FAILED_MESSAGE;
        (req.session as any).contactForm = req.body;
        return res.redirect('/contact-us');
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
      const captchaToken = typeof req.body?.captcha === 'string' ? req.body.captcha : '';
      if (!captchaService.isValid(captchaToken, 'newsletter', typeof req.ip === 'string' ? req.ip : '')) {
        sendJson(false, CAPTCHA_FAILED_MESSAGE);
        return;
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
